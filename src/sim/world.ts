import type { House } from './interiors';
import { authoredX, authoredZ, migrateWorldPosition, WEST_PAD, WORLD_LAYOUT, worldZ } from './worldLayout';
import { START_TIME, worldTime } from './worldClock';
import { buildRoom, insideDoor, outsideDoor, presentResidents, roomAction, roomZone } from './interiors';
import { PlayerSavePayload } from '../api/client';
import {
  ICE_SPIRIT_ATTACK_INTERVAL, ITEM_BY_ID, RICOCHET_LEG_TIME, RICOCHET_SEEK_RANGE, RICOCHET_SPEED, RICOCHET_TURN_ACCEL,
  RICOCHET_TURN_RATE,
} from '../data/items';
import { seedFog, trackExploration } from './exploration';
import { emptyGear, normalizeEquipped } from './gearSlots';
import { canTravel, discoverWaystone, HUNTS, huntPay, restoreJournal, SEALS } from './fieldJournal';
import {
  ALIEN_Z,
  createTrainingMeadowMap,
  getTileAt,
  getTrainingDummies,
  getZoneInfoAt,
  sampleSupportHeight,
  XENON_GATE_X,
} from './map';
import { COUPON, EARTH, HOMESTEADS } from './travellerHomes';
import { applyVenom, createInitialMobs, createRoomMob, damageMob, resetAllMobsOnPlayerDeath, stepMobs, venomTickDamage } from './mobs';
import { stepFrontierFloor } from './frontierCombat';
import { checkSimulationInvariants, INVARIANTS_ENABLED } from './invariants';
import { HOT_DOG_GATE, HOT_DOG_GATE_ALERT, HOT_DOG_GATE_BARRIER_ID, HOT_DOG_GATE_QUEST_ID, isHotDogGateOpen, syncHotDogGate } from './hotDogGate';
import { activeMainQuest, MAIN_GATE_QUEST_ID, questLabel, stepMainLineVisits, syncMainLine } from './mainLine';
import {
  acceptQuest,
  addItemToInventory,
  allocateStatPoint,
  applyLaserKnockback,
  buyShopItem,
  completeQuest,
  createInitialPlayer,
  damagePlayer,
  equipInventoryItem,
  grantPlayerXp,
  onMobKilledByPlayer,
  recalcPlayerDerivedStats,
  rollPlayerDamage,
  respawnPlayer,
  respawnSecondsRemaining,
  sellInventoryItem,
  setPlayerJobTier,
  stepPlayer,
  toggleSnailMount,
  TOWN_TELEPORT_COOLDOWN_SEC,
  unequipSlot,
  upgradeSkillLevel,
  usableJobTier,
  useConsumableItem,
  xpForNextLevel,
} from './player';
import { normalizeSkillTree, skillTreeSaveFields } from './progression';
import {
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  EquipSlot,
  GameMap,
  HazardTelegraph,
  InputState,
  MapProp,
  MobState,
  NpcDef,
  PlayerClass,
  PlayerState,
  ProjectileState,
  SimEvent,
  StatAllocation,
  SummonState,
  WorldDrop,
  WorldSnapshot,
} from './types';

export const FIXED_DT = 1 / 60;
/** Per-tick hero displacement (tiles) above which render interpolation snaps instead of sliding. */
const INTERP_MAX_STEP = 2.5;
const SAVE_KEY = 'become_sigma_save_v3';

export class GameWorld {
  readonly map: GameMap;
  player: PlayerState;
  readonly mobs: MobState[];
  readonly drops: WorldDrop[] = [];
  readonly projectiles: ProjectileState[] = [];
  readonly summons: SummonState[] = [];
  readonly hazards: HazardTelegraph[] = [];
  private onCloudSave?: (payload: PlayerSavePayload) => void;

  private tickCount = 0;
  private overlapTicks = 0;
  private accumulator = 0;
  // Render interpolation: hero position before / after the latest fixed tick.
  private prevX = 0; private prevY = 0; private prevZ = 0;
  private tickX = 0; private tickY = 0; private tickZ = 0;
  private interpRoom: GameMap | null = null;
  private interpReady = false;
  private readonly renderPos = { x: 0, y: 0, z: 0 };
  private pendingJumpPress = false;
  private pendingMountPress = false;
  private pendingSkillSlot: number | null = null;
  private pendingSkillFromMouse = false;
  private pendingAim: InputState['aimWorld'] = null;
  private pendingInteract = false;
  private pendingHpPot = false;
  private pendingMpPot = false;
  private pendingEvents: SimEvent[] = [];
  private clockSeconds = START_TIME;
  private readonly rooms = new Map<string,GameMap>();
  private room: GameMap | null = null;
  private get house() { return this.map.houses.find(h => h.id === this.room?.id); }
  /**
   * Monsters and loot of the current room. Always empty outside rooms with an encounter, so ordinary
   * interiors keep their no-combat step. Owned here, not by the cached room map, so a reload or a new
   * hero never inherits a half-finished fight.
   */
  private readonly roomMobs: MobState[] = [];
  private readonly roomDrops: WorldDrop[] = [];
  /** Seconds until the encounter's resident turns (0 = not waking). */
  private wakeTimer = 0;
  private earthRoutine?: number;
  private get liveMobs(): MobState[] { return this.room ? this.roomMobs : this.mobs; }
  private get liveMap(): GameMap { return this.room ?? this.map; }
  private get liveDrops(): WorldDrop[] { return this.room ? this.roomDrops : this.drops; }

  /** Ends any room fight and stands the encounter's resident in the form the hero's journal calls for. */
  private resetRoomEncounter(): void {
    this.roomMobs.length = 0;
    this.roomDrops.length = 0;
    this.wakeTimer = 0;
    const h = this.house;
    if (this.room && h?.encounter) this.room.npcs = presentResidents(h, this.player.journal);
  }

  /** The cursed resident turns: the boss rises where they stood, with a slow opening so the hero can react. */
  private wakeRoomBoss(events: SimEvent[]): void {
    const h = this.house, e = h?.encounter, room = this.room;
    if (!h || !e || !room || this.roomMobs.length || this.player.journal.clearedEncounters.includes(e.boss)) return;
    const boss = createRoomMob(`room_${e.boss}`, e.boss, e.spawn.x, e.spawn.z, room, e.arena);
    boss.fieldZoneId = getZoneInfoAt(h.x, h.z).id;
    Object.assign(boss, { state: 'special', stateTimer: 1.6, attackCooldown: 2.4, rangedCooldown: 3.2,
      specialCooldown: 5, dashCooldown: 3.5, jumpCooldown: 3 });
    this.roomMobs.push(boss);
    room.npcs = presentResidents(h, this.player.journal, true);
    events.push({ type: 'sfx', sound: 'boss_roar' });
    events.push({ type: 'aoe_burst', x: boss.x, y: 1, z: boss.z, radius: 3.2, color: 0x9be7ff });
    events.push({ type: 'toast', text: e.wakeText, tone: 'warn' });
  }

  /** After every room tick: a fallen encounter boss is saved for good and the freed resident appears. */
  private settleRoomEncounter(events: SimEvent[]): void {
    const h = this.house, e = h?.encounter, room = this.room;
    if (!h || !e || !room) return;
    const boss = this.roomMobs.find(m => m.kind === e.boss);
    if (!boss || boss.alive) return;
    const journal = this.player.journal;
    if (!journal.clearedEncounters.includes(e.boss)) journal.clearedEncounters.push(e.boss);
    // Its adds already despawned (onBossDefeated). Shots and telegraphs end with the fight: the calm
    // room step no longer moves projectiles, so any left in flight would hang in the air.
    this.roomMobs.length = 0;
    this.hazards.length = 0;
    this.projectiles.length = 0;
    room.npcs = presentResidents(h, journal);
    events.push({ type: 'aoe_burst', x: boss.x, y: 1, z: boss.z, radius: 3.6, color: 0xfff3b0 });
    events.push({ type: 'toast', text: e.winText, tone: 'epic' });
    this.saveToStorage();
  }

  private roomFor(h:House): GameMap {
    let room=this.rooms.get(h.id);
    if (!room) { room=buildRoom(h,this.map); this.rooms.set(h.id,room); }
    return room;
  }

  private entrance() {
    if (this.room) return;
    let closest:House|undefined;
    let range=1.65;
    for (const house of this.map.houses) {
      const door=outsideDoor(house);
      if(Math.abs(this.player.y-door.y)>=1.6)continue;
      const distance=Math.hypot(this.player.x-door.x,this.player.z-door.z);
      if(distance<range){closest=house;range=distance;}
    }
    return closest;
  }

  private changeRoom(h?: House):void {
    this.player.inferno = undefined;
    const previous=this.house;
    if(!h && !previous) return;
    this.earthRoutine = undefined;
    this.room=h?this.roomFor(h):null;
    this.player.journal.roomId=h?.id;
    const at=h?insideDoor(h):outsideDoor(previous!);
    const maxReach = h ? 3 : (at.y ?? 0) + 3.0;
    const rawFloor = sampleSupportHeight(this.room ?? this.map, at.x, at.z, this.player.radius, maxReach);
    const floor = rawFloor > -50 ? rawFloor : (at.y ?? 0);
    Object.assign(this.player,at,{y:floor+.05,groundY:floor,vx:0,vy:0,vz:0,grounded:false,
      travelAttack:null,pendingStrike:null,bufferedSkill:null,skyVolley:null,beamTimer:0,attackAnimTimer:0,doubleJumpAnimTimer:0});
    this.projectiles.length=this.hazards.length=this.summons.length=0;
    this.resetRoomEncounter();
  }

  private interactWithHouse(events: SimEvent[]): boolean {
    const h = this.house;
    if (h) {
      const action = roomAction(h, this.player.x, this.player.z, this.earthRoutine===undefined ? this.room?.npcs : []);
      if (!action) return false;
      if (action.kind === 'exit') {
        this.changeRoom();
      } else if (action.kind === 'npc' && action.npc) {
        const npc = action.npc;
        if (npc.id === 'earth') {
          this.earthRoutine ??= 0;
          return true;
        }
        events.push({ type: 'sfx', sound: 'npc_talk' });
        if (npc.rotatingDialogue) {
          const counts = this.player.journal.conversations;
          const visit = counts[npc.id] = (counts[npc.id] ?? 0) + 1;
          if (npc.id === 'nandino' && visit === 4) {
            addItemToInventory(this.player, COUPON, 7);
            events.push({type:'sfx',sound:'loot'}, {type:'toast',text:'Nandino gave you 7 five-minute 2× EXP coupons.',tone:'epic'});
          }
          this.saveToStorage();
        }
        events.push({ type: 'interact_npc', npcId: npc.id });
        // The plea is the last thing the cursed resident says before the frost takes over.
        if (h.encounter?.triggerNpcId === action.npc.id && !this.wakeTimer && !this.roomMobs.length) {
          this.wakeTimer = h.encounter.wakeDelay;
        }
        return true;
      } else {
        if (h.id === 'willow-inn') {
          this.player.hp = this.player.maxHp;
          this.player.mp = this.player.maxMp;
        }
        events.push({ type: 'toast', text: h.note, tone: 'info' });
      }
    } else {
      const doorway = this.entrance();
      if (!doorway) return false;
      this.changeRoom(doorway);
    }
    events.push({ type: 'sfx', sound: 'ui_click' });
    this.saveToStorage();
    return true;
  }

  triggerInteract(): void {
    this.pendingInteract = true;
  }

  teleportToCoords(worldX: number, worldZ: number): boolean {
    const cx = Math.max(2, Math.min(this.map.width - 3, Math.floor(worldX)));
    const cz = Math.max(2, Math.min(this.map.depth - 3, Math.floor(worldZ)));
    // Spiral search for nearest walkable tile around the clicked world map point
    let bestTile = null as (typeof this.map.tiles)[number] | null;
    for (let r = 0; r <= 12 && !bestTile; r++) {
      for (let dz = -r; dz <= r && !bestTile; dz++) {
        for (let dx = -r; dx <= r && !bestTile; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const tx = cx + dx;
          const tz = cz + dz;
          if (tx < 2 || tz < 2 || tx >= this.map.width - 2 || tz >= this.map.depth - 2) continue;
          const t = this.map.tiles[tz * this.map.width + tx];
          if (t && t.walkable && t.surface !== 'sky_void' && t.surface !== 'water' && t.surface !== 'lava') {
            bestTile = t;
          }
        }
      }
    }
    if (!bestTile) return false;
    this.changeRoom();
    this.player.travelAttack = this.player.pendingStrike = this.player.bufferedSkill = this.player.skyVolley = null;
    this.player.attackAnimTimer = this.player.beamTimer = 0;
    this.player.x = bestTile.tx + 0.5;
    this.player.y = bestTile.height + 0.14;
    this.player.z = bestTile.tz + 0.5;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.grounded = false;
    const zone = getZoneInfoAt(this.player.x, this.player.z);
    this.pendingEvents.push({ type: 'sfx', sound: 'magic' });
    discoverWaystone(this.player, this.map, this.pendingEvents);
    this.pendingEvents.push({ type: 'toast', text: `Admin Warp → ${zone.name} (${Math.round(this.player.x)}, ${Math.round(this.player.z)})`, tone: 'epic' });
    this.saveToStorage();
    return true;
  }

  private autoSaveTimer = 0;
  private mainLineLevel = 0;
  private alienGuardCooldown = 0;
  private bounceCooldown = 0;
  private campfireRegenTimer = 0;
  private readonly signProps: MapProp[];
  private readonly alienGuardProps: MapProp[];
  private readonly alienGateSealProp: MapProp | null;
  private readonly hotDogGateBarrier: MapProp | null;
  private readonly shrineProps: MapProp[];
  private readonly chestProps: MapProp[];
  private readonly bounceProps: MapProp[];
  private readonly campfireProps: MapProp[];

  constructor(initialClass: PlayerClass = 'Warrior') {
    this.map = createTrainingMeadowMap();
    this.signProps = this.map.props.filter((p) => (p.kind === 'signpost' || p.kind === 'bulletin_board') && Boolean(p.signTitle));
    this.alienGuardProps = this.map.props.filter((p) => p.kind === 'alien_guard');
    this.alienGateSealProp = this.map.props.find((p) => p.kind === 'alien_gate_seal') ?? null;
    this.hotDogGateBarrier = this.map.props.find((p) => p.id === HOT_DOG_GATE_BARRIER_ID) ?? null;
    this.shrineProps = this.map.props.filter((p) => p.kind === 'healing_shrine');
    this.chestProps = this.map.props.filter((p) => p.kind === 'treasure_chest');
    this.bounceProps = this.map.props.filter((p) => p.kind === 'bounce_shroom');
    this.campfireProps = this.map.props.filter((p) => p.kind === 'campfire');
    this.player = createInitialPlayer(this.map, initialClass);
    seedFog(this.player, this.map);
    syncHotDogGate(this.hotDogGateBarrier, this.player);
    this.mobs = createInitialMobs(this.map);
  }

  /** The causeway guards let this hero into the Hot Dog Kingdom (src/sim/hotDogGate.ts). */
  isHotDogGateOpen(): boolean {
    return isHotDogGateOpen(this.player);
  }

  isXenonGateUnlocked(): boolean {
    // Ezra's side line, or the Path of Sigma quest that hands over the passkey (also when a bracket start skipped it).
    if (this.player.quests.some((q) => (q.questId === 'q_xenon_gate_3' || q.questId === MAIN_GATE_QUEST_ID) && q.status === 'completed')) {
      return true;
    }
    return this.player.inventory.some((e) => e.itemId === 'q_xenon_gate_key' && e.qty > 0);
  }

  hasSavedGame(): boolean {
    try {
      return Boolean(window.localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  setCloudSaveHook(fn: (payload: PlayerSavePayload) => void): void {
    this.onCloudSave = fn;
  }

  exportSavePayload(): PlayerSavePayload {
    return {
      journal: {...restoreJournal(this.player.journal), expBuffRemaining:this.player.expBuffTimer, worldLayout:WORLD_LAYOUT, clockSeconds:this.clockSeconds},
      className: this.player.className,
      appearance: { ...this.player.appearance },
      level: this.player.level,
      xp: this.player.xp,
      xpToNext: this.player.xpToNext,
      gold: this.player.gold,
      ap: this.player.ap,
      stats: { ...this.player.stats },
      ...skillTreeSaveFields(this.player),
      weaponStars: this.player.weaponStars,
      bossKills: this.player.bossKills,
      totalKills: this.player.totalKills,
      baseMaxHp: this.player.baseMaxHp,
      baseMaxMp: this.player.baseMaxMp,
      inventory: this.player.inventory.map((e) => ({ ...e })),
      equipped: { ...emptyGear(), ...this.player.equipped },
      quests: this.player.quests.map((q) => ({ ...q })),
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
    };
  }

  applySavePayload(saved: PlayerSavePayload): void {
    const app = saved.appearance ? { ...DEFAULT_APPEARANCE, ...saved.appearance } : { ...DEFAULT_APPEARANCE };
    const p = createInitialPlayer(this.map, saved.className ?? 'Warrior', app);
    Object.assign(p, saved);
    // Per-job skill ranks and SP pools; legacy saves (one shared rank list and SP pool) are migrated here.
    const skills = normalizeSkillTree(saved);
    p.skillRanks = skills.skillRanks;
    p.tierSp = skills.tierSp;
    Reflect.deleteProperty(p, 'skillLevels');
    Reflect.deleteProperty(p, 'sp');
    p.journal = restoreJournal(saved.journal);
    p.expBuffTimer = p.journal.expBuffRemaining ?? 0;
    const savedHouse = this.map.houses.find(h=>h.id===p.journal.roomId);
    this.earthRoutine = undefined;
    this.room = savedHouse ? this.roomFor(savedHouse) : null;
    p.journal.roomId = this.room?.id;
    const savedMap = this.room ?? this.map;
    const savedClock = p.journal.clockSeconds;
    this.clockSeconds = typeof savedClock === 'number' && Number.isFinite(savedClock) && savedClock >= 0 ? savedClock : START_TIME;
    if (!this.room && (p.journal.worldLayout ?? 0) < WORLD_LAYOUT && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      Object.assign(p,migrateWorldPosition(p.x,p.z,p.journal.worldLayout??0));
    }
    const pin = p.journal.customPin;
    if (pin && (p.journal.worldLayout ?? 0) === 4) p.journal.customPin = { x: pin.x + WEST_PAD, z: pin.z };
    p.journal.worldLayout = WORLD_LAYOUT;
    p.appearance = app;
    p.stats = {
      str: saved.stats?.str ?? p.stats.str,
      dex: saved.stats?.dex ?? p.stats.dex,
      int: saved.stats?.int ?? p.stats.int,
      luk: saved.stats?.luk ?? p.stats.luk,
      cdr: saved.stats?.cdr ?? 2,
    };
    const savedInventory = Array.isArray(p.inventory) ? p.inventory : [];
    p.inventory = [];
    for (const entry of savedInventory) {
      const id = entry.itemId === 'weapon_scroll_100' ? 'weapon_scroll_70' : entry.itemId;
      if (ITEM_BY_ID[id] && entry.qty > 0) addItemToInventory(p,id,entry.qty);
    }
    // Old saves have no ring holders; wrong-kind, unknown, under-level, other-class and repeated rings are dropped.
    p.equipped = normalizeEquipped(p.equipped, def => p.level >= def.levelReq && (!def.classReq || def.classReq === p.className));
    // Keep position safely on walkable ground (auto-reposition legacy pre-expansion saves to Training Meadow spawn!)
    if (!this.room) {
      const site=HOMESTEADS.find(s=>Math.abs(p.x-s.x)<s.halfWidth+p.radius && Math.abs(p.z-s.z)<s.halfDepth+p.radius);
      const h=site && this.map.houses.find(h=>h.id===site.kind);
      if (h) Object.assign(p,outsideDoor(h));
    }
    const tileAtSaved = getTileAt(savedMap, Math.floor(p.x), Math.floor(p.z));
    const supportAtSaved = sampleSupportHeight(savedMap, p.x, p.z, p.radius, (p.y ?? 0) + 1.5);
    if (
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.z) ||
      p.x < 1 ||
      p.x > savedMap.width - 1 ||
      p.z < 1 ||
      p.z > savedMap.depth - 1 ||
      !tileAtSaved ||
      tileAtSaved.surface === 'sky_void' ||
      supportAtSaved < -5
    ) {
      p.x = savedMap.spawn.x;
      p.y = savedMap.spawn.y;
      p.z = savedMap.spawn.z;
    }
    p.dead = false;
    p.deathCause = '';
    p.respawnAvailableAt = 0;
    p.burnTimer = 0;
    p.chillTimer = 0;
    p.poisonTimer = 0;
    p.poisonTickTimer = 0;
    p.shockTimer = 0;
    p.inWater = false;
    p.inLava = false;
    p.mountState = 'none';
    p.mountAnimTimer = 0;
    p.leapSlamAttack = null;
    p.skyVolley = null;
    p.guardBuffTimer = 0;
    p.beamTimer = 0;
    p.townTeleportCooldown = 0;
    p.xpToNext = xpForNextLevel(p.level);
    // Highest open tier whose basic attack is learned.
    p.jobTier = usableJobTier(p, 3);
    recalcPlayerDerivedStats(p);
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    seedFog(p, this.map, Boolean(this.room));
    // Heroes saved before the Path of Sigma join it at the first quest of their level bracket.
    const mainLineEvents: SimEvent[] = [];
    syncMainLine(p, mainLineEvents);
    this.player = p;
    syncHotDogGate(this.hotDogGateBarrier, p);
    this.resetEncounter();
    this.resetRoomEncounter();
    this.pendingEvents.push(...mainLineEvents);
  }

  saveToStorage(syncCloud = true): void {
    const data = this.exportSavePayload();
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
    if (syncCloud) this.onCloudSave?.(data);
  }

  loadFromStorage(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw) as PlayerSavePayload;
      this.applySavePayload(saved);
      return true;
    } catch {
      return false;
    }
  }

  resetForClass(cls: PlayerClass, appearance: CharacterAppearance = DEFAULT_APPEARANCE): void {
    this.earthRoutine = undefined;
    this.room = null;
    this.resetRoomEncounter();
    this.clockSeconds = START_TIME;
    this.player = createInitialPlayer(this.map, cls, appearance);
    seedFog(this.player, this.map);
    syncHotDogGate(this.hotDogGateBarrier, this.player);
    this.resetEncounter();
    const first = activeMainQuest(this.player);
    if (first) this.pendingEvents.push({ type: 'toast', text: questLabel(first), tone: 'epic' });
  }

  private resetEncounter(): void {
    this.mobs.splice(0, this.mobs.length, ...createInitialMobs(this.map));
    this.drops.length = 0;
    this.projectiles.length = 0;
    this.summons.length = 0;
    this.hazards.length = 0;
    this.autoSaveTimer = this.accumulator = 0;
    this.pendingEvents = [];
    this.pendingJumpPress = this.pendingInteract = this.pendingHpPot = this.pendingMpPot = false;
    this.pendingSkillSlot = null;
  }

  setWaypoint(id: string): boolean {
    if (!this.map.fastTravelPoints.some(pt => pt.id === id)) return false;
    this.player.journal.customPin = null;
    this.player.journal.waypoint = this.player.journal.waypoint === id ? null : id;
    this.saveToStorage();
    return true;
  }

  setCustomPin(worldX: number, worldZ: number): boolean {
    const x = Math.max(2, Math.min(this.map.width - 3, worldX));
    const z = Math.max(2, Math.min(this.map.depth - 3, worldZ));
    this.player.journal.waypoint = null;
    this.player.journal.customPin = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
    const zone = getZoneInfoAt(x, z);
    this.pendingEvents.push({ type: 'sfx', sound: 'ui_click' });
    this.pendingEvents.push({ type: 'toast', text: `📍 Map Pin placed in ${zone.name} (${Math.round(x)}, ${Math.round(z)})! Follow the arrow!`, tone: 'info' });
    this.saveToStorage();
    return true;
  }

  toggleMount(): void {
    toggleSnailMount(this.player, this.pendingEvents);
  }

  travelToWaystone(id: string): boolean {
    const zone = getZoneInfoAt(this.player.x, this.player.z);
    return canTravel(this.player, id, this.room?'havenbrook-town':zone.id) && this.teleportToPoint(id);
  }

  manageHunt(id: string, action: 'start' | 'abandon' | 'collect'): boolean {
    const def = HUNTS.find(h => h.id === id);
    const journal = this.player.journal;
    if (!def || this.player.level < def.level) return false;
    if (action === 'start') {
      if (journal.hunt) return false;
      journal.hunt = { id, progress: 0, ...huntPay(this.player.level, def) };
      journal.waypoint = def.zone;
    } else {
      const active = journal.hunt;
      if (active?.id !== id) return false;
      if (action === 'collect') {
        if (active.progress < def.count) return false;
        this.player.gold += active.gold;
        grantPlayerXp(this.player, active.xp, this.pendingEvents);
        journal.huntsFinished++;
        this.pendingEvents.push({ type: 'toast', text: `Contract paid · ${active.gold}G`, tone: 'loot' });
      }
      journal.hunt = null;
      if (journal.waypoint === def.zone) journal.waypoint = null;
    }
    this.saveToStorage();
    return true;
  }

  claimSeal(id: string): boolean {
    const def = SEALS.find(seal => seal.id === id);
    if (!def || this.player.journal.seals.includes(id) || def.count(this.player) < def.goal) return false;
    this.player.journal.seals.push(id);
    this.player.gold += def.gold;
    this.pendingEvents.push({ type: 'toast', text: `${def.title} seal · +${def.gold}G`, tone: 'epic' });
    this.saveToStorage();
    return true;
  }

  teleportToPoint(pointId: string): boolean {
    const pt = this.map.fastTravelPoints.find((p) => p.id === pointId);
    if (!pt) return false;
    this.changeRoom();
    this.player.travelAttack = this.player.pendingStrike = this.player.bufferedSkill = this.player.skyVolley = null;
    this.player.attackAnimTimer = this.player.beamTimer = 0;
    this.player.x = pt.x;
    this.player.y = pt.y + 0.12;
    this.player.z = pt.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.grounded = false;
    this.pendingEvents.push({ type: 'sfx', sound: 'magic' });
    discoverWaystone(this.player, this.map, this.pendingEvents);
    this.pendingEvents.push({ type: 'toast', text: `Arrived at ${pt.name}`, tone: 'info' });
    this.saveToStorage();
    return true;
  }

  allocateStat(stat: keyof StatAllocation, count = 1): boolean {
    const ok = allocateStatPoint(this.player, stat, this.pendingEvents, count);
    if (ok) this.saveToStorage();
    return ok;
  }

  upgradeSkill(tier: 1 | 2 | 3, slot: 0 | 1 | 2 | 3, count = 1): boolean {
    const ok = upgradeSkillLevel(this.player, tier, slot, this.pendingEvents, count);
    if (ok) this.saveToStorage();
    return ok;
  }

  setJobTier(tier: 1 | 2 | 3): boolean {
    const ok = setPlayerJobTier(this.player, tier, this.pendingEvents);
    if (ok) this.saveToStorage();
    return ok;
  }

  respawnHero(): boolean {
    if (!this.player.dead || respawnSecondsRemaining(this.player) > 0) return false;
    this.changeRoom();
    respawnPlayer(this.player, this.map, this.pendingEvents);
    this.saveToStorage();
    return true;
  }

  acceptQuest(questId: string): boolean {
    const ok = acceptQuest(this.player, questId, this.pendingEvents);
    if (ok) this.saveToStorage();
    return ok;
  }

  completeQuest(questId: string): boolean {
    const ok = completeQuest(this.player, questId, this.pendingEvents);
    if (ok) {
      syncMainLine(this.player, this.pendingEvents, questId);
      if (questId === 'q_xenon_gate_3') {
        this.pendingEvents.push({
          type: 'toast',
          text: '🗝 Xenon Rift Gate UNSEALED! Head south of Cloudstep Terraces to enter Xenon Expanse!',
          tone: 'epic',
        });
      }
      if (questId === HOT_DOG_GATE_QUEST_ID) {
        syncHotDogGate(this.hotDogGateBarrier, this.player);
        this.pendingEvents.push({
          type: 'toast',
          text: 'Word travels west: the causeway guards Natty and Zaymoney raise their swords. The Hot Dog Kingdom is open to you.',
          tone: 'epic',
        });
      }
      this.saveToStorage();
    }
    return ok;
  }

  teleportToTown(bypassCooldown = false): boolean {
    if (!bypassCooldown && this.player.townTeleportCooldown > 0) {
      const rem = Math.ceil(this.player.townTeleportCooldown);
      const mins = Math.floor(rem / 60);
      const secs = String(rem % 60).padStart(2, '0');
      this.pendingEvents.push({ type: 'sfx', sound: 'ui_click' });
      this.pendingEvents.push({
        type: 'toast',
        text: `⏳ Havenbrook Fast Travel on cooldown (${mins}:${secs} remaining)`,
        tone: 'warn',
      });
      return false;
    }
    this.changeRoom();
    this.player.travelAttack = this.player.pendingStrike = this.player.bufferedSkill = null;
    this.player.leapSlamAttack = null;
    this.player.attackAnimTimer = 0;
    this.player.x = this.map.townSpawn.x;
    this.player.y = this.map.townSpawn.y + 0.1;
    this.player.z = this.map.townSpawn.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    if (!bypassCooldown) {
      this.player.townTeleportCooldown = TOWN_TELEPORT_COOLDOWN_SEC;
    }
    this.pendingEvents.push({ type: 'sfx', sound: 'magic' });
    this.pendingEvents.push({ type: 'toast', text: 'Fast-traveled to Havenbrook Town! (3:00 cooldown started)', tone: 'info' });
    return true;
  }

  equipItem(itemId: string): boolean {
    return equipInventoryItem(this.player, itemId, this.pendingEvents);
  }

  unequipItem(slot: EquipSlot): boolean {
    return unequipSlot(this.player, slot, this.pendingEvents);
  }

  useItem(itemId: string): boolean {
    const used=useConsumableItem(this.player,itemId,this.map,this.pendingEvents);
    if(used && this.room && ITEM_BY_ID[itemId]?.stats?.teleportTown) {
      this.room=null; this.player.journal.roomId=undefined;
      this.resetRoomEncounter();
    }
    return used;
  }

  buyItem(itemId: string): boolean {
    return buyShopItem(this.player, itemId, this.pendingEvents);
  }

  sellItem(itemId: string): boolean {
    return sellInventoryItem(this.player, itemId, this.pendingEvents);
  }

  findNearbyNpc(): NpcDef | null {
    if (this.room) return null;
    let best: NpcDef | null = null;
    let bestDist = 2.6;
    for (const npc of this.map.npcs) {
      const d = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best;
  }

  findNearbySign(): MapProp | null {
    if (this.room) return null;
    let best: MapProp | null = null;
    let bestDist = 2.35;
    for (const prop of this.signProps) {
      const d = Math.hypot(prop.x - this.player.x, prop.z - this.player.z);
      if (d < bestDist && Math.abs(prop.baseY - this.player.y) < 2.2) {
        bestDist = d;
        best = prop;
      }
    }
    return best;
  }

  findNearbyChest(): MapProp | null {
    if (this.room) return null;
    let best: MapProp | null = null;
    let bestDist = 2.2;
    const opened = this.player.journal.openedChests;
    for (const prop of this.chestProps) {
      if (opened.includes(prop.id)) continue;
      const d = Math.hypot(prop.x - this.player.x, prop.z - this.player.z);
      if (d < bestDist && Math.abs(prop.baseY - this.player.y) < 2.2) {
        bestDist = d;
        best = prop;
      }
    }
    return best;
  }

  findNearbyShrine(): MapProp | null {
    if (this.room) return null;
    let best: MapProp | null = null;
    let bestDist = 2.7;
    for (const prop of this.shrineProps) {
      const d = Math.hypot(prop.x - this.player.x, prop.z - this.player.z);
      if (d < bestDist && Math.abs(prop.baseY - this.player.y) < 2.4) {
        bestDist = d;
        best = prop;
      }
    }
    return best;
  }

  private interactWithLandmark(events: SimEvent[]): boolean {
    const chest = this.findNearbyChest();
    if (chest) {
      this.player.journal.openedChests.push(chest.id);
      const gold = chest.chestGold ?? 150;
      this.player.gold += gold;
      let itemText = '';
      if (chest.chestItemId && ITEM_BY_ID[chest.chestItemId]) {
        addItemToInventory(this.player, chest.chestItemId, 1);
        const item = ITEM_BY_ID[chest.chestItemId];
        itemText = ` + ${item.icon} ${item.name}`;
      }
      events.push({ type: 'sfx', sound: 'loot' });
      events.push({ type: 'aoe_burst', x: chest.x, y: chest.baseY + 0.7, z: chest.z, radius: 2.2, color: 0xffd43b });
      events.push({ type: 'pickup_gold', amount: gold, x: chest.x, y: chest.baseY + 1.1, z: chest.z });
      events.push({
        type: 'toast',
        text: `🧰 ${chest.chestTitle ?? 'Treasure Chest'} opened! +${gold}G${itemText}`,
        tone: 'epic',
      });
      this.saveToStorage();
      return true;
    }

    const shrine = this.findNearbyShrine();
    if (shrine) {
      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      this.player.burnTimer = 0;
      this.player.chillTimer = 0;
      this.player.poisonTimer = 0;
      this.player.poisonTickTimer = 0;
      this.player.shockTimer = 0;
      this.player.buffTimer = Math.max(this.player.buffTimer, 25);
      events.push({ type: 'sfx', sound: 'magic' });
      events.push({ type: 'aoe_burst', x: shrine.x, y: shrine.baseY + 1.2, z: shrine.z, radius: 3.0, color: 0x66ffcc });
      events.push({
        type: 'toast',
        text: '✨ Healing Shrine Blessing! Full HP/MP, Debuffs Cleansed & 25s Aura!',
        tone: 'epic',
      });
      this.saveToStorage();
      return true;
    }

    return false;
  }

  private stepWorldLandmarks(dt: number, events: SimEvent[]): void {
    if (this.player.dead) return;
    // Bouncy Spring Mushrooms — super-hop launch pads!
    if (this.bounceCooldown > 0) {
      this.bounceCooldown = Math.max(0, this.bounceCooldown - dt);
    } else {
      for (const shroom of this.bounceProps) {
        const d = Math.hypot(shroom.x - this.player.x, shroom.z - this.player.z);
        if (d < 1.15 && Math.abs(this.player.y - shroom.baseY) < 1.05 && this.player.vy <= 2.4) {
          this.player.vy = 14.8;
          this.player.grounded = false;
          this.player.jumpsRemaining = this.player.maxJumps;
          this.bounceCooldown = 0.55;
          events.push({ type: 'sfx', sound: 'dash' });
          events.push({ type: 'aoe_burst', x: shroom.x, y: shroom.baseY + 0.55, z: shroom.z, radius: 1.9, color: 0xc77dff });
          events.push({ type: 'toast', text: '🍄 Boing! Spring Mushroom Boost!', tone: 'info' });
          break;
        }
      }
    }

    // Cozy Campfire Warmth — thaws frostbite & restores HP every second!
    this.campfireRegenTimer += dt;
    if (this.campfireRegenTimer >= 1.0) {
      this.campfireRegenTimer -= 1.0;
      if (!this.player.inLava) {
        for (const fire of this.campfireProps) {
          const d = Math.hypot(fire.x - this.player.x, fire.z - this.player.z);
          if (d <= 3.3 && Math.abs(this.player.y - fire.baseY) < 1.9) {
            this.player.chillTimer = 0;
            if (this.player.hp < this.player.maxHp) {
              const heal = Math.max(4, Math.round(this.player.maxHp * 0.035));
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
            }
            break;
          }
        }
      }
    }
  }

  update(frameDt: number, input: InputState): WorldSnapshot {
    const clampedDt = Math.min(frameDt, 0.1);
    this.accumulator += clampedDt;
    this.clockSeconds += frameDt;
    const frameEvents = this.pendingEvents;
    this.pendingEvents = [];

    // Anything that moved the hero outside a fixed tick (respawn, fast travel, load, room swap) snaps.
    if (!this.interpReady || this.interpRoom !== this.room || this.player.x !== this.tickX ||
        this.player.y !== this.tickY || this.player.z !== this.tickZ) this.snapInterp();

    if (input.jumpPressedThisTick) this.pendingJumpPress = true;
    if (input.mountPressed) this.pendingMountPress = true;
    if (input.skillSlotPressed !== null) {
      this.pendingSkillSlot = input.skillSlotPressed;
      this.pendingSkillFromMouse = input.skillFromMouse;
      this.pendingAim = input.aimWorld;
    }
    if (input.interactPressed) this.pendingInteract = true;
    if (input.useHpPotionPressed) this.pendingHpPot = true;
    if (input.useMpPotionPressed) this.pendingMpPot = true;

    while (this.accumulator >= FIXED_DT) {
      const tickInput: InputState = {
        ...input,
        jumpPressedThisTick: this.pendingJumpPress,
        mountPressed: this.pendingMountPress,
        skillSlotPressed: this.pendingSkillSlot,
        skillFromMouse: this.pendingSkillFromMouse,
        aimWorld: this.pendingAim,
        cursorAim: input.aimWorld ?? null,
        interactPressed: this.pendingInteract,
        useHpPotionPressed: this.pendingHpPot,
        useMpPotionPressed: this.pendingMpPot,
      };
      this.pendingJumpPress = false;
      this.pendingMountPress = false;
      this.pendingSkillSlot = null;
      this.pendingSkillFromMouse = false;
      this.pendingInteract = false;
      this.pendingHpPot = false;
      this.pendingMpPot = false;

      if (this.player.dead) {
        this.snapInterp();
        this.tickCount++;
        this.accumulator -= FIXED_DT;
        continue;
      }

      const tickStartRoom = this.room;
      this.prevX = this.player.x; this.prevY = this.player.y; this.prevZ = this.player.z;

      const wasDead = this.player.dead;

      if (tickInput.interactPressed && !this.interactWithHouse(frameEvents) && !this.interactWithLandmark(frameEvents)) {
        const npc = this.findNearbyNpc();
        if (npc) {
          frameEvents.push({ type: 'sfx', sound: 'npc_talk' });
          frameEvents.push({ type: 'interact_npc', npcId: npc.id });
        } else {
          const sign = this.findNearbySign();
          if (sign && sign.signTitle) {
            frameEvents.push({ type: 'sfx', sound: 'ui_click' });
            frameEvents.push({ type: 'read_sign', title: sign.signTitle, lines: sign.signLines ?? [] });
          }
        }
      }

      if(this.room){
        if (this.earthRoutine !== undefined) {
          this.earthRoutine += FIXED_DT;
          if (this.earthRoutine >= EARTH.duration) {
            this.earthRoutine = undefined;
            frameEvents.push({type:'sfx',sound:'earth_grunt'},{type:'toast',text:'Earth grunts.',tone:'info'});
          }
        }
        if (this.wakeTimer > 0) {
          this.wakeTimer = Math.max(0, this.wakeTimer - FIXED_DT);
          if (this.wakeTimer === 0) this.wakeRoomBoss(frameEvents);
        }
        if (this.roomMobs.length) {
          // A room fight: the room map, its own monsters and loot, and the shared projectiles and telegraphs.
          stepPlayer(this.player, tickInput, this.room, this.roomMobs, this.roomDrops, this.projectiles, FIXED_DT, frameEvents, this.summons);
          stepMobs(this.roomMobs, this.player, this.room, this.projectiles, this.hazards, FIXED_DT, frameEvents);
          this.stepAfflictions(FIXED_DT, frameEvents);
          this.stepSummons(FIXED_DT, frameEvents);
          this.stepProjectiles(FIXED_DT, frameEvents);
          this.stepHazards(FIXED_DT, frameEvents);
          this.stepDrops(FIXED_DT, frameEvents);
          this.settleRoomEncounter(frameEvents);
        } else {
          stepPlayer(this.player,{...tickInput,skillSlotPressed:null},this.room,[],[],[],FIXED_DT,frameEvents);
          // Spoils left on the floor after a room fight can still be picked up.
          if (this.roomDrops.length) this.stepDrops(FIXED_DT, frameEvents);
        }
      } else {
        syncHotDogGate(this.hotDogGateBarrier, this.player);
        stepPlayer(this.player, tickInput, this.map, this.mobs, this.drops, this.projectiles, FIXED_DT, frameEvents, this.summons);
        stepMobs(this.mobs, this.player, this.map, this.projectiles, this.hazards, FIXED_DT, frameEvents);
        this.stepAfflictions(FIXED_DT, frameEvents);
        this.stepSummons(FIXED_DT, frameEvents);
        stepFrontierFloor(this.map, this.player, this.tickCount, this.hazards);
        this.stepWorldLandmarks(FIXED_DT, frameEvents);
        this.stepAlienBorderGuards(FIXED_DT, frameEvents);
        this.stepProjectiles(FIXED_DT, frameEvents);
        this.stepHazards(FIXED_DT, frameEvents);
        this.stepDrops(FIXED_DT, frameEvents);
        if (this.tickCount % 12 === 0) {
          discoverWaystone(this.player, this.map, frameEvents);
          trackExploration(this.player, frameEvents);
          stepMainLineVisits(this.player, this.map.npcs, frameEvents);
          // Auto-clear custom double-click map pin once player arrives!
          const cp = this.player.journal.customPin;
          if (cp && Math.hypot(this.player.x - cp.x, this.player.z - cp.z) <= 5.5) {
            this.player.journal.customPin = null;
            frameEvents.push({ type: 'sfx', sound: 'ui_click' });
            frameEvents.push({ type: 'toast', text: '📍 Arrived at your pinned destination!', tone: 'epic' });
          }
        }
      }

      // The next Path of Sigma quest opens as soon as the hero reaches its level.
      if (this.tickCount % 12 === 0 && this.player.level !== this.mainLineLevel) {
        this.mainLineLevel = this.player.level;
        syncMainLine(this.player, frameEvents);
      }

      // Restore ALL alive monsters & bosses to full HP whenever the player dies!
      if (!wasDead && this.player.dead) {
        resetAllMobsOnPlayerDeath(this.mobs);
        resetAllMobsOnPlayerDeath(this.roomMobs);
        this.summons.length = 0;
      }

      // Auto-save every 1 minute (60s)!
      this.autoSaveTimer += FIXED_DT;
      if (this.autoSaveTimer >= 60) {
        this.autoSaveTimer = 0;
        this.saveToStorage();
      }

      // Teleports, room changes and deaths must not slide across the map.
      if (this.room !== tickStartRoom || this.player.dead ||
          Math.hypot(this.player.x - this.prevX, this.player.z - this.prevZ) > INTERP_MAX_STEP ||
          Math.abs(this.player.y - this.prevY) > INTERP_MAX_STEP) {
        this.snapInterp();
      } else {
        this.tickX = this.player.x; this.tickY = this.player.y; this.tickZ = this.player.z;
      }
      this.tickCount++;
      this.accumulator -= FIXED_DT;
      if (INVARIANTS_ENABLED) {
        this.overlapTicks = checkSimulationInvariants({ player: this.player, map: this.liveMap, tick: this.tickCount, overlapTicks: this.overlapTicks });
      }
    }

    const alpha = Math.min(1, Math.max(0, this.accumulator / FIXED_DT));
    this.renderPos.x = this.prevX + (this.tickX - this.prevX) * alpha;
    this.renderPos.y = this.prevY + (this.tickY - this.prevY) * alpha;
    this.renderPos.z = this.prevZ + (this.tickZ - this.prevZ) * alpha;

    const house = this.house;
    const exterior=house ? outsideDoor(house) : this.player;
    const outdoorZone=getZoneInfoAt(exterior.x,exterior.z);
    const zone = house ? roomZone(house, Boolean(house.encounter && this.player.journal.clearedEncounters.includes(house.encounter.boss))) : outdoorZone;
    let activeBoss: MobState | null = null;
    let bestBossDist = 18;
    for (const m of this.liveMobs) {
      if (!m.isBoss || !m.alive) continue;
      const d = Math.hypot(m.x - this.player.x, m.z - this.player.z);
      if (d < bestBossDist && Math.abs(m.y - this.player.y) < 3.0) {
        bestBossDist = d;
        activeBoss = m;
      }
    }

    const insideAct = house ? roomAction(house, this.player.x, this.player.z, this.earthRoutine===undefined ? this.room?.npcs : []) : null;
    const outsideEntry = !house ? this.entrance() : undefined;
    const nearbyChest = !house && !outsideEntry ? this.findNearbyChest() : null;
    const nearbyShrine = !house && !outsideEntry && !nearbyChest ? this.findNearbyShrine() : null;
    const nearbySign = !house && !outsideEntry && !nearbyChest && !nearbyShrine ? this.findNearbySign() : null;
    const doorway = house
      ? insideAct?.label ?? null
      : outsideEntry
        ? outsideEntry.name
        : nearbyChest
          ? `Open: ${nearbyChest.chestTitle ?? 'Treasure Chest'}`
          : nearbyShrine
            ? 'Pray: Healing Shrine'
            : nearbySign?.signTitle
              ? `Read: ${nearbySign.signTitle}`
              : null;
    const doorAnchor = house
      ? insideAct?.anchor ?? null
      : outsideEntry
        ? (() => {
            const d = outsideDoor(outsideEntry);
            return outsideEntry.facade ?? {x:d.x,y:d.y+1.35,z:d.z};
          })()
        : nearbyChest
          ? { x: nearbyChest.x, y: nearbyChest.baseY + 1.15, z: nearbyChest.z }
          : nearbyShrine
            ? { x: nearbyShrine.x, y: nearbyShrine.baseY + 2.2, z: nearbyShrine.z }
            : nearbySign
              ? { x: nearbySign.x, y: nearbySign.baseY + 1.48, z: nearbySign.z }
              : null;

    const xenonGateUnlocked = this.isXenonGateUnlocked();
    if (this.alienGateSealProp) {
      this.alienGateSealProp.solid = !xenonGateUnlocked;
    }

    // Alien Guard chatbox detection (~10 player sizes = ~12 tiles away!)
    let guardAlert: { x: number; y: number; z: number; text: string } | null = null;
    if (!house && !this.player.dead && Math.abs(this.player.z - worldZ(ALIEN_Z)) <= 13.5) {
      let nearestGuard: MapProp | null = null;
      let bestDist = 13.5;
      for (const prop of this.alienGuardProps) {
        const d = Math.hypot(this.player.x - prop.x, this.player.z - prop.z);
        if (d < bestDist) {
          bestDist = d;
          nearestGuard = prop;
        }
      }
      const inUnlockedGateLane = xenonGateUnlocked && Math.abs(authoredX(this.player.x,authoredZ(this.player.z)) - XENON_GATE_X) <= 8.5;
      if (nearestGuard && !inUnlockedGateLane) {
        guardAlert = {
          x: nearestGuard.x,
          y: nearestGuard.baseY + 7.25,
          z: nearestGuard.z,
          text: 'Back up, you are not sigma enough to enter',
        };
      }
    }
    const hotDogGateOpen = this.isHotDogGateOpen();
    // The causeway guards call out to anyone approaching the crossed swords before earning passage.
    if (!guardAlert && !house && !hotDogGateOpen && !this.player.dead && this.player.x > HOT_DOG_GATE.x &&
      Math.abs(this.player.x - HOT_DOG_GATE.guardX) < 9 && Math.abs(this.player.z - HOT_DOG_GATE.z) < 9) {
      const [north, south] = HOT_DOG_GATE.guardZ;
      const guardZ = Math.abs(this.player.z - north) < Math.abs(this.player.z - south) ? north : south;
      guardAlert = { x: HOT_DOG_GATE.guardX, y: (this.hotDogGateBarrier?.baseY ?? 0) + 5.4, z: guardZ, text: HOT_DOG_GATE_ALERT };
    }

    return {
      room: this.room,
      earthRoutine: this.earthRoutine,
      doorway,
      doorAnchor,
      tick: this.tickCount,
      alpha,
      renderPos: this.renderPos,
      player: this.player,
      mobs: this.liveMobs,
      drops: this.liveDrops,
      projectiles: this.projectiles,
      summons: this.room && !this.roomMobs.length ? [] : this.summons,
      hazards: this.hazards,
      zone,
      time: worldTime(this.clockSeconds,outdoorZone.id,Boolean(this.room)),
      activeBoss,
      nearbyNpc: this.findNearbyNpc(),
      xenonGateUnlocked,
      hotDogGateOpen,
      guardAlert,
      events: frameEvents,
    };
  }

  private snapInterp(): void {
    const p = this.player;
    this.prevX = this.tickX = p.x; this.prevY = this.tickY = p.y; this.prevZ = this.tickZ = p.z;
    this.interpRoom = this.room;
    this.interpReady = true;
  }

  private stepAlienBorderGuards(dt: number, events: SimEvent[]): void {
    if (this.alienGuardCooldown > 0) {
      this.alienGuardCooldown = Math.max(0, this.alienGuardCooldown - dt);
      return;
    }
    if (this.player.dead) return;
    // Fast spatial reject unless near the Xenon Expanse Containment Border Wall (z ≈ ALIEN_Z)
    if (Math.abs(this.player.z - worldZ(ALIEN_Z)) > 9.5) return;

    const gateUnlocked = this.isXenonGateUnlocked();
    // Allow players who unlocked the Xenon Rift Gate via Pilgrim Ezra's 3-quest line to pass through the gate safely!
    if (gateUnlocked && Math.abs(authoredX(this.player.x,authoredZ(this.player.z)) - XENON_GATE_X) <= 7.5) return;

    let nearestGuard: MapProp | null = null;
    let bestDist = 9.5;
    for (const prop of this.alienGuardProps) {
      const d = Math.hypot(this.player.x - prop.x, this.player.z - prop.z);
      if (d < bestDist) {
        bestDist = d;
        nearestGuard = prop;
      }
    }
    if (!nearestGuard) return;

    // Trigger laser knockback when player gets within ~6.8 tiles of the sealed wall!
    if (Math.abs(this.player.z - nearestGuard.z) <= 6.8) {
      applyLaserKnockback(
        this.player,
        this.map,
        nearestGuard.x,
        nearestGuard.baseY + 5.7,
        nearestGuard.z,
        events,
      );
      this.alienGuardCooldown = 1.25;
    }
  }

  private stepProjectiles(dt: number, events: SimEvent[]): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      if (p.homing !== undefined) this.steerHoming(p, dt);
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      const field = this.liveMap;
      if (p.life >= p.maxLife || p.x < 1 || p.x > field.width - 1 || p.z < 1 || p.z > field.depth - 1) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const speed = Math.hypot(p.vx, p.vz) || 1;
      const dxN = p.vx / speed;
      const dzN = p.vz / speed;

      if (p.fromPlayer) {
        let collided = false;
        // Check training dummies
        for (const prop of getTrainingDummies(field)) {
          if (p.hitIds.has(prop.id)) continue;
          if (Math.hypot(prop.x - p.x, prop.z - p.z) <= prop.halfWidth + p.radius) {
            p.hitIds.add(prop.id);
            collided = true;
            events.push({ type: 'sfx', sound: 'hit' });
            events.push({
              type: 'dummy_hit',
              propId: prop.id,
              x: prop.x,
              y: prop.baseY + prop.height,
              z: prop.z,
              damage: p.damage,
              hitDirX: dxN,
              hitDirZ: dzN,
              isFlaming: p.style === 'fireball' || p.style === 'flame_arrow',
            });
            break;
          }
        }

        // Check mobs
        if (!collided) {
          for (const mob of this.liveMobs) {
            if (!mob.alive || p.hitIds.has(mob.id)) continue;
            if (Math.hypot(mob.x - p.x, mob.z - p.z) <= mob.radius + p.radius + 0.15) {
              p.hitIds.add(mob.id);
              collided = true;
              const isFlaming = p.style === 'fireball' || p.style === 'flame_arrow' || p.style === 'comet_arrow';
              events.push({ type: 'sfx', sound: 'hit' });
              const killed = damageMob(mob, p.damage, dxN, dzN, isFlaming, false, this.liveDrops, events);
              if (killed) onMobKilledByPlayer(this.player, mob, events);
              else if (p.onHit === 'poison' && applyVenom(mob)) {
                events.push({ type: 'affliction_fx', x: mob.x, y: mob.y + mob.height * 0.6, z: mob.z, color: 0x8ce99a });
              } else if (p.onHit === 'frost' && !mob.isBoss) {
                mob.slowTimer = Math.max(mob.slowTimer ?? 0, 1.0);
              }
              // Fireball AoE splash!
              if (p.splashRadius > 0) {
                events.push({ type: 'aoe_burst', x: p.x, y: p.y, z: p.z, radius: p.splashRadius, color: 0xff6d00 });
                for (const other of this.liveMobs) {
                  if (!other.alive || other.id === mob.id) continue;
                  if (Math.hypot(other.x - p.x, other.z - p.z) <= p.splashRadius) {
                    const splashKill = damageMob(
                      other,
                      Math.max(2, Math.round(p.damage * 0.75)),
                      dxN,
                      dzN,
                      true,
                      false,
                      this.liveDrops,
                      events,
                    );
                    if (splashKill) onMobKilledByPlayer(this.player, other, events);
                  }
                }
              }
              break;
            }
          }
        }

        if (collided && !this.ricochet(p, events)) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Boss projectile hitting player
        if (p.y + p.radius >= this.player.y && p.y - p.radius <= this.player.y + 1.5 &&
          Math.hypot(this.player.x - p.x, this.player.z - p.z) <= this.player.radius + p.radius) {
          damagePlayer(this.player, field, p.damage, dxN, dzN, events);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  /** The nearest live enemy within RICOCHET_SEEK_RANGE of the shot that it has not struck yet. */
  private freshTarget(p: ProjectileState): MobState | null {
    let best: MobState | null = null;
    let bestDist = RICOCHET_SEEK_RANGE;
    for (const mob of this.liveMobs) {
      if (!mob.alive || mob.kind === 'healing_pillar' || p.hitIds.has(mob.id) || Math.abs(mob.y - this.player.y) > 3) continue;
      const d = Math.hypot(mob.x - p.x, mob.z - p.z);
      if (d < bestDist) {
        bestDist = d;
        best = mob;
      }
    }
    return best;
  }

  /**
   * Homing shots turn toward their target by at most RICOCHET_TURN_RATE rad/s, rising by RICOCHET_TURN_ACCEL each
   * second of the leg so the arrow can never orbit a target forever. A dead or lost target is swapped for a fresh one.
   */
  private steerHoming(p: ProjectileState, dt: number): void {
    let target = p.homing ?? null;
    if (target && (!target.alive || p.hitIds.has(target.id))) {
      target = p.homing = this.freshTarget(p);
      p.homingTime = 0;
    }
    if (!target) return;
    p.homingTime = (p.homingTime ?? 0) + dt;
    const heading = Math.atan2(p.vz, p.vx);
    let turn = Math.atan2(target.z - p.z, target.x - p.x) - heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const maxTurn = (RICOCHET_TURN_RATE + RICOCHET_TURN_ACCEL * p.homingTime) * dt;
    const next = heading + Math.max(-maxTurn, Math.min(maxTurn, turn));
    const speed = Math.hypot(p.vx, p.vz) || RICOCHET_SPEED;
    p.vx = Math.cos(next) * speed;
    p.vz = Math.sin(next) * speed;
  }

  /**
   * Ricochet Comet Arrow: lock onto the nearest enemy it has not hit yet and kick halfway toward it; homing steers the
   * rest of the way. False when the arrow is spent.
   */
  private ricochet(p: ProjectileState, events: SimEvent[]): boolean {
    if (!p.bounces || p.bounces <= 0) return false;
    const best = this.freshTarget(p);
    if (!best) return false;
    const heading = Math.atan2(p.vz, p.vx);
    let turn = Math.atan2(best.z - p.z, best.x - p.x) - heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const kicked = heading + turn * 0.5;
    const speed = Math.hypot(p.vx, p.vz) || RICOCHET_SPEED;
    p.vx = Math.cos(kicked) * speed;
    p.vz = Math.sin(kicked) * speed;
    p.homing = best;
    p.homingTime = 0;
    p.life = 0;
    p.maxLife = RICOCHET_LEG_TIME;
    p.bounces -= 1;
    events.push({ type: 'affliction_fx', x: p.x, y: p.y, z: p.z, color: 0xffd43b });
    return true;
  }

  /** Venom ticks: through damageMob (boss roar invulnerability and shells apply) with normal kill credit. */
  private stepAfflictions(dt: number, events: SimEvent[]): void {
    for (const mob of this.liveMobs) {
      if (!mob.poisonTimer) continue;
      if (!mob.alive) {
        mob.poisonTimer = mob.poisonTick = 0;
        continue;
      }
      const step = Math.min(dt, mob.poisonTimer);
      mob.poisonTimer -= step;
      mob.poisonTick = (mob.poisonTick ?? 0) + step;
      if (mob.poisonTick >= 1 - 1e-6) {
        mob.poisonTick -= 1;
        events.push({ type: 'affliction_fx', x: mob.x, y: mob.y + mob.height * 0.6, z: mob.z, color: 0x8ce99a });
        const killed = damageMob(mob, venomTickDamage(mob), 0, 0, false, false, this.liveDrops, events, false);
        if (killed) onMobKilledByPlayer(this.player, mob, events);
      }
      if (mob.poisonTimer <= 1e-6) mob.poisonTimer = mob.poisonTick = 0;
    }
  }

  /** The Mage's ice spirit: hovers beside the hero and hurls frost bolts at the nearest foe in reach. */
  private stepSummons(dt: number, events: SimEvent[]): void {
    const p = this.player;
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const s = this.summons[i];
      s.life -= dt;
      if (s.life <= 0 || p.dead) {
        events.push({ type: 'affliction_fx', x: s.x, y: s.y, z: s.z, color: 0x9be7ff });
        this.summons.splice(i, 1);
        continue;
      }
      // Follow at the hero's shoulder with a gentle bob.
      const t = s.maxLife - s.life;
      const tx = p.x + Math.cos(t * 1.3) * 0.9;
      const tz = p.z + Math.sin(t * 1.3) * 0.9;
      const follow = 1 - Math.exp(-5 * dt);
      s.x += (tx - s.x) * follow;
      s.z += (tz - s.z) * follow;
      s.y += (p.y + 1.45 + Math.sin(t * 3.1) * 0.12 - s.y) * follow;
      s.sinceThrow += dt;
      // Face the last target for a moment after a throw, otherwise look where the hero looks.
      if (s.sinceThrow > 0.8) s.aimAngle = p.facingAngle;
      s.attackTimer -= dt;
      if (s.attackTimer > 0) continue;
      let target: MobState | null = null;
      let bestDist = s.reach;
      for (const mob of this.liveMobs) {
        if (!mob.alive || mob.kind === 'healing_pillar' || Math.abs(mob.y - p.y) > 3) continue;
        const d = Math.hypot(mob.x - s.x, mob.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          target = mob;
        }
      }
      if (!target) {
        s.attackTimer = 0.2;
        continue;
      }
      s.attackTimer = ICE_SPIRIT_ATTACK_INTERVAL;
      const dx = target.x - s.x;
      const dz = target.z - s.z;
      const len = Math.hypot(dx, dz) || 1;
      const speed = 14;
      // The centurion thrusts its spear and the thrust looses an ice javelin.
      s.aimAngle = Math.atan2(dz, dx);
      s.sinceThrow = 0;
      this.projectiles.push({
        id: `${s.id}_bolt_${this.tickCount}`,
        fromPlayer: true,
        style: 'ice_javelin',
        x: s.x,
        y: s.y - 0.3,
        z: s.z,
        vx: (dx / len) * speed,
        vz: (dz / len) * speed,
        damage: rollPlayerDamage(p, s.min, s.max).dmg,
        radius: 0.34,
        splashRadius: 0,
        life: 0,
        maxLife: len / speed + 0.35,
        hitIds: new Set(),
        onHit: 'frost',
      });
      events.push({ type: 'sfx', sound: 'magic' });
    }
  }

  private stepHazards(dt: number, events: SimEvent[]): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;
      if (h.timer <= 0 && !h.detonated) {
        h.detonated = true;
        events.push({ type: 'sfx', sound: 'flaming_slash' });
        events.push({ type: 'aoe_burst', x: h.x, y: h.y + 0.3, z: h.z, radius: h.radius, color: h.color ?? 0xff4500 });
        const dist = Math.hypot(this.player.x - h.x, this.player.z - h.z);
        if (dist <= h.radius + this.player.radius && dist + this.player.radius >= (h.innerRadius ?? 0) &&
          Math.abs(this.player.y - h.y) < (h.clearance ?? 3)) {
          const nx = dist > 0.01 ? (this.player.x - h.x) / dist : 1;
          const nz = dist > 0.01 ? (this.player.z - h.z) / dist : 0;
          damagePlayer(this.player, this.liveMap, h.damage, nx, nz, events);
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  private stepDrops(dt: number, events: SimEvent[]): void {
    const drops = this.liveDrops;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      if (d.age > 45) {
        drops.splice(i, 1);
        continue;
      }

      // Gravity & bounce onto ground
      d.vy -= 18 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const floor = Math.max(0, sampleSupportHeight(this.liveMap, d.x, d.z, 0.2, d.y + 1.5));
      if (d.y <= floor + 0.34) {
        d.y = floor + 0.34;
        d.vy = Math.abs(d.vy) > 1.8 ? -d.vy * 0.35 : 0;
        d.vx *= 0.72;
        d.vz *= 0.72;
      }

      // Magnetic pickup once settled slightly (after 0.25s)
      if (d.age > 0.25) {
        const dx = this.player.x - d.x;
        const dz = this.player.z - d.z;
        const dist = Math.hypot(dx, dz);
        const magnetRange = d.kind === 'item' ? 1.7 : 2.8;
        if (dist < magnetRange && dist > 0.05) {
          const pull = 9.5 * dt;
          d.x += (dx / dist) * pull;
          d.z += (dz / dist) * pull;
        }
        if (dist < 0.65) {
          d.collected = true;
          if (d.kind === 'xp_orb') {
            grantPlayerXp(this.player, d.amount, events);
            events.push({ type: 'sfx', sound: 'xp' });
            events.push({ type: 'pickup_xp', amount: d.amount, x: this.player.x, y: this.player.y + 1.2, z: this.player.z });
          } else if (d.kind === 'gold') {
            this.player.gold += d.amount;
            events.push({ type: 'sfx', sound: 'coin' });
            events.push({ type: 'pickup_gold', amount: d.amount, x: this.player.x, y: this.player.y + 1.1, z: this.player.z });
          } else if (d.kind === 'item' && d.itemId) {
            addItemToInventory(this.player, d.itemId, d.amount);
            const item = ITEM_BY_ID[d.itemId];
            events.push({ type: 'sfx', sound: 'loot' });
            events.push({ type: 'pickup_item', itemId: d.itemId, x: this.player.x, y: this.player.y + 1.2, z: this.player.z });
            if (item) {
              const isTrace = item.id === 'sigma_trace';
              events.push({
                type: 'toast',
                text: isTrace ? `💠 RARE DROP! Found ${item.name}!` : `Looted ${item.icon} ${item.name}!`,
                tone: isTrace || item.rarity === 'legendary' || item.rarity === 'epic' ? 'epic' : 'loot',
              });
            }
          }
          drops.splice(i, 1);
        }
      }
    }
  }
}
