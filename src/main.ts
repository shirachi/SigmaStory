import './style.css';
import './ui/parchment.css';
import {
  adminDeletePlayer,
  adminUpdatePlayer,
  AuthUser,
  fetchAdminPlayers,
  fetchSession,
  loginAccount,
  logoutAccount,
  PlayerSavePayload,
  registerAccount,
  saveCharacterToDb,
} from './api/client';
import { ITEM_BY_ID } from './data/items';
import { AudioEngine } from './audio/audioEngine';
import { InputManager } from './input/inputManager';
import { loadKeybinds, saveKeybinds } from './input/keybinds';
import { GameRenderer } from './render/scene';
import { PlayerClass } from './sim/types';
import { GameWorld } from './sim/world';
import { createInitialPlayer } from './sim/player';
import { HudController } from './ui/hud';
import { FramePacer, normalizeFrameCap } from './render/framePacing';
import { loadDisplaySettings, saveDisplaySettings, clampBrightness } from './displaySettings';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudLayer = document.getElementById('hud-layer') as HTMLElement;

const display = loadDisplaySettings();
const pacer = new FramePacer(display.frameCap);
// CSS brightness filter on the game canvas only (HUD untouched); removed entirely at 100%.
const applyBrightness = () => { canvas.style.filter = display.brightness === 100 ? '' : `brightness(${display.brightness / 100})`; };
applyBrightness();

const audio = new AudioEngine();
const world = new GameWorld('Warrior');
const renderer = new GameRenderer(canvas, world.map);
const initialKeybinds = loadKeybinds();

let currentUser: AuthUser | null = null;
let latestCloudSave: PlayerSavePayload | null = null;
let playing = false;
let previewHero = world.player;
let cloudWrite: Promise<void> = Promise.resolve();

const initialPortraits: Record<PlayerClass, string> = {
  Warrior: renderer.classSprites.Warrior.portraitDataUrl,
  Mage: renderer.classSprites.Mage.portraitDataUrl,
  Archer: renderer.classSprites.Archer.portraitDataUrl,
};

function queueCloudSave(payload: PlayerSavePayload): Promise<void> {
  const user = currentUser;
  if (!user) return Promise.resolve();
  latestCloudSave = payload;
  const pending = cloudWrite.then(async () => {
    if (currentUser === user) await saveCharacterToDb(payload);
  });
  cloudWrite = pending.catch(() => {});
  return pending;
}
world.setCloudSaveHook(payload => { void queueCloudSave(payload).catch(() => {}); });

const syncPlayerAppearanceVisual = () => {
  renderer.syncPlayerVisual(
    world.player.className,
    world.player.appearance,
    world.player.equipped,
  );
};

const hud = new HudController(
  hudLayer,
  world.map,
  initialPortraits,
  audio.getSettings(),
  initialKeybinds,
  world.hasSavedGame(),
  {
    guide: {
      pin: id => world.setWaypoint(id),
      pinCoords: (x, z) => world.setCustomPin(x, z),
      travel: id => (currentUser?.role === 'admin' ? world.teleportToPoint(id) : world.travelToWaystone(id)),
      hunt: (id, action) => world.manageHunt(id, action),
      seal: id => world.claimSeal(id),
      mobs: () => world.mobs,
      isAdmin: () => currentUser?.role === 'admin',
      adminTeleportCoords: (x, z) => world.teleportToCoords(x, z),
    },
    onLeaveGame: () => {
      if (playing) world.saveToStorage();
      playing = false;
    },
    onStartGame: (cls, appearance) => {
      playing = true;
      audio.unlockAndStart();
      world.resetForClass(cls, appearance);
      world.saveToStorage();
      syncPlayerAppearanceVisual();
      const acctNote = currentUser ? ` (Cloud DB: ${currentUser.username})` : ' (Guest — sign in to save to DB)';
      hud.pushToast(`Entered as ${cls} in starter rags${acctNote}! Press [T] for Havenbrook Town!`, 'info');
    },
    onContinueGame: () => {
      playing = true;
      audio.unlockAndStart();
      if (latestCloudSave) {
        world.applySavePayload(latestCloudSave);
        syncPlayerAppearanceVisual();
        hud.pushToast(`Loaded from DB: LV.${world.player.level} ${world.player.className}!`, 'epic');
        return;
      }
      if (world.loadFromStorage()) {
        syncPlayerAppearanceVisual();
        hud.pushToast(`Welcome back, LV.${world.player.level} ${world.player.className}!`, 'epic');
      }
    },
    onSelectPreviewClass: (cls, appearance) => {
      previewHero = createInitialPlayer(world.map, cls, appearance);
    },
    onLogin: async (username, password) => {
      const res = await loginAccount(username, password);
      currentUser = res.user;
      latestCloudSave = res.save;
      hud.setAuthState(
        currentUser,
        latestCloudSave,
        `Signed in as ${currentUser.username}${currentUser.role === 'admin' ? ' (Admin DB unlocked!)' : ''}`,
      );
      if (latestCloudSave) {
        world.applySavePayload(latestCloudSave);
        syncPlayerAppearanceVisual();
      }
    },
    onRegister: async (username, password) => {
      const res = await registerAccount(username, password);
      currentUser = res.user;
      latestCloudSave = res.save;
      hud.setAuthState(
        currentUser,
        latestCloudSave,
        `Account "${currentUser.username}" created! Choose your Class & design your Hero.`,
        false,
        'class',
      );
      hud.enterCharacterCreation();
    },
    onLogout: async () => {
      await logoutAccount();
      currentUser = null;
      latestCloudSave = null;
      hud.setAuthState(null, null, 'Signed out.');
    },
    onManualSave: async () => {
      if (!playing) return;
      const payload = world.exportSavePayload();
      world.saveToStorage(false);
      if (!currentUser) {
        hud.pushToast('Saved locally! Sign in on the Main Menu to sync to SQLite DB.', 'info');
        return;
      }
      try {
        await queueCloudSave(payload);
        hud.pushToast(`Saved ${currentUser.username} (LV.${world.player.level}) to SQLite DB!`, 'epic');
      } catch (err) {
        hud.pushToast(`DB Save error: ${(err as Error).message}`, 'warn');
      }
    },
    onFetchAdminPlayers: async () => {
      return fetchAdminPlayers();
    },
    onAdminUpdatePlayer: async (userId, patch) => {
      if (currentUser?.id === userId) await cloudWrite;
      const updated = await adminUpdatePlayer(userId, patch);
      // If admin modified their own active account, reflect level & inventory live in-game immediately!
      if (currentUser && updated.id === currentUser.id && updated.save) {
        latestCloudSave = updated.save;
        world.applySavePayload(updated.save);
        syncPlayerAppearanceVisual();
        hud.setAuthState(currentUser, latestCloudSave, `Signed in as ${currentUser.username} (Admin DB synced!)`, false, 'keep');
      }
      return updated;
    },
    onAdminDeletePlayer: async (userId) => {
      await adminDeletePlayer(userId);
    },
    onAdminFastTravel: (pointId) => {
      world.teleportToPoint(pointId);
    },
    onToggleMount: () => {
      world.toggleMount();
    },
    onEquipItem: (itemId) => {
      world.equipItem(itemId);
      syncPlayerAppearanceVisual();
      world.saveToStorage();
    },
    onUnequipSlot: (slot) => {
      world.unequipItem(slot);
      syncPlayerAppearanceVisual();
      world.saveToStorage();
    },
    onUseItem: (itemId) => {
      world.useItem(itemId);
      world.saveToStorage();
    },
    onBuyItem: (itemId) => {
      world.buyItem(itemId);
      world.saveToStorage();
    },
    onSellItem: (itemId) => {
      world.sellItem(itemId);
      world.saveToStorage();
    },
    onAllocateStat: (stat, count = 1) => {
      world.allocateStat(stat, count);
    },
    onUpgradeSkill: (tier, slot, count = 1) => {
      world.upgradeSkill(tier, slot, count);
    },
    onSetJobTier: (tier) => {
      world.setJobTier(tier);
    },
    onRespawn: () => world.respawnHero(),
    onAcceptQuest: (questId) => {
      world.acceptQuest(questId);
    },
    onCompleteQuest: (questId) => {
      world.completeQuest(questId);
    },
    onFastTravelTown: () => {
      world.teleportToTown();
    },
    onInteractClick: () => {
      world.triggerInteract();
    },
    onUpdateAudio: (patch) => {
      audio.updateSettings(patch);
    },
    onUpdateGraphics: (patch) => {
      if (patch.frameCap !== undefined) display.frameCap = normalizeFrameCap(patch.frameCap);
      if (patch.brightness !== undefined) display.brightness = clampBrightness(patch.brightness);
      if (patch.frameCap !== undefined || patch.brightness !== undefined) {
        pacer.setCap(display.frameCap);
        applyBrightness();
        saveDisplaySettings(display);
      }
      if (patch.pixelScale !== undefined) renderer.setPixelScale(patch.pixelScale);
      if (patch.resolution !== undefined) renderer.setResolution(patch.resolution.width, patch.resolution.height);
      if (patch.shadows !== undefined) renderer.setShadowsEnabled(patch.shadows);
      if (patch.screenShake !== undefined) renderer.setScreenShakeEnabled(patch.screenShake);
    },
    onUpdateKeybinds: (next) => {
      saveKeybinds(next);
      input.setKeybinds(next);
    },
    onUiClick: () => {
      audio.unlockAndStart();
      audio.playSfx('ui_click');
    },
  },
);

hud.bindToolbarHandlers(() => world.player);
renderer.setPortraitChangeHook((url) => hud.setActivePortrait(url));

// Restore existing database login session automatically on reload
void fetchSession().then((session) => {
  if (!session || playing || currentUser) return;
  currentUser = session.user;
  latestCloudSave = session.save;
  hud.setAuthState(
    currentUser,
    latestCloudSave,
    `Signed in as ${currentUser.username}${currentUser.role === 'admin' ? ' (Admin DB unlocked!)' : ''}`,
  );
  if (latestCloudSave) {
    world.applySavePayload(latestCloudSave);
    syncPlayerAppearanceVisual();
  }
});

for (const cls of ['Warrior', 'Mage', 'Archer'] as PlayerClass[]) {
  renderer.classSprites[cls].onPortraitReady((url) => hud.setClassPortrait(cls, url));
}

const input = new InputManager(
  {
    onToggleDebug: () => hud.toggleDebug(),
    onToggleInventory: () => hud.toggleInventory(world.player),
    onToggleCharacter: () => hud.toggleCharacterSheet(world.player),
    onToggleQuests: () => hud.toggleQuestLog(world.player),
    onToggleJournal: () => hud.toggleJournal(),
    onToggleMinimap: () => hud.toggleMinimapZoom(),
    onToggleSettings: () => hud.toggleSettings(),
    onToggleAdmin: () => {
      void hud.toggleAdminConsole(false);
    },
    onFastTravelTown: () => world.teleportToTown(),
    isUiBlocking: () => hud.isBlockingGameplay(),
  },
  initialKeybinds,
);

window.addEventListener('resize', () => {
  renderer.resize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let elapsed = 0;
let lastMapFrame = -1;
let lastHudFrame = -1;

function frame(now: number): void {
  requestAnimationFrame(frame);
  // Frame cap: skip this display refresh. lastTime only advances on rendered frames, so the
  // simulation still receives the full elapsed time and the game speed is unaffected.
  if (!pacer.shouldRender(now)) return;
  const elapsedFrame = Math.max(0,(now - lastTime) / 1000);
  const dt = Math.min(elapsedFrame, 0.1);
  lastTime = now;
  elapsed += dt;

  const currentInput = input.sampleInput();
  const mouseNdc = input.getMouseNdc();
  // Always project live screen cursor to world ground plane so ALL skills aim toward the cursor!
  if (mouseNdc) {
    currentInput.aimWorld = renderer.cameraController.screenToWorldOnPlane(
      mouseNdc.x,
      mouseNdc.y,
      world.player.y,
    );
  }

  const snapshot = world.update(playing && !hud.isBlockingGameplay() && !document.hidden ? Math.min(elapsedFrame,2) : 0, currentInput);
  audio.setWorldMusic(snapshot.zone.id, snapshot.zone.bgmTheme, snapshot.time.night, Boolean(snapshot.room));
  renderer.render(playing ? snapshot : { ...snapshot, player: previewHero, renderPos: previewHero }, dt);

  for (const ev of snapshot.events) {
    switch (ev.type) {
      case 'sfx':
        audio.playSfx(ev.sound);
        break;
      case 'dummy_hit':
      case 'mob_hit': {
        hud.recordPlayerDamage(ev.damage);
        const s = renderer.worldToScreen(ev.x, ev.y + 0.35, ev.z);
        const cls = ev.isCrit ? 'crit-hit' : ev.isFlaming ? 'flaming-hit' : '';
        hud.spawnFloatingText(
          s.x,
          s.y,
          ev.isCrit ? `${ev.damage}★` : ev.isFlaming ? `${ev.damage}!` : String(ev.damage),
          cls,
        );
        break;
      }
      case 'player_hit': {
        const s = renderer.worldToScreen(ev.x, ev.y + 0.45, ev.z);
        hud.spawnFloatingText(s.x, s.y, `-${ev.damage}`, 'player-hurt');
        break;
      }
      case 'level_up': {
        const s = renderer.worldToScreen(ev.x, ev.y + 0.4, ev.z);
        hud.spawnFloatingText(s.x, s.y, `LEVEL UP! LV.${ev.level}`, 'level-up-banner');
        break;
      }
      case 'rank_up': {
        const s = renderer.worldToScreen(ev.x, ev.y + 0.6, ev.z);
        hud.spawnFloatingText(s.x, s.y, `RANK UP: ${ev.rank.toUpperCase()}!`, 'level-up-banner');
        break;
      }
      case 'pickup_xp': {
        hud.pushPickupFeed(`✦ +${ev.amount.toLocaleString()} EXP`, 'xp');
        const s = renderer.worldToScreen(ev.x, ev.y + 0.25, ev.z);
        hud.spawnFloatingText(s.x, s.y, `+${ev.amount} XP`, 'xp-gain');
        break;
      }
      case 'pickup_gold': {
        hud.pushPickupFeed(`🪙 +${ev.amount.toLocaleString()} Gold`, 'gold');
        const s = renderer.worldToScreen(ev.x, ev.y + 0.15, ev.z);
        hud.spawnFloatingText(s.x, s.y, `+${ev.amount}G`, 'gold-gain');
        break;
      }
      case 'pickup_item': {
        const itemDef = ITEM_BY_ID[ev.itemId];
        if (itemDef) {
          hud.pushPickupFeed(itemDef.name, 'item', itemDef.id);
        }
        break;
      }
      case 'boss_fullscreen_warn':
        hud.showBossCataclysmAlert(ev.bossName, false, `COSMIC CATACLYSM IN ${ev.seconds}s — 75% MAX HP UNAVOIDABLE!`);
        break;
      case 'boss_phase':
        hud.showBossPhaseBanner(ev.bossName, ev.phaseName, ev.banner, ev.enraged, ev.final);
        break;
      case 'boss_fullscreen_blast':
        hud.showBossCataclysmAlert(ev.bossName, true, `COSMIC CATACLYSM HIT FOR -${ev.damage.toLocaleString()} HP!`);
        break;
      case 'interact_npc':
        hud.openNpcDialog(ev.npcId, snapshot.player,snapshot.time);
        break;
      case 'read_sign':
        hud.openSignDialog(ev.title, ev.lines);
        break;
      case 'player_died':
        hud.showDeathScreen(ev.cause, snapshot.player, snapshot.zone);
        break;
      case 'toast':
        hud.pushToast(ev.text, ev.tone, ev.icon);
        break;
    }
  }

  if (!hud.isBlockingGameplay() && elapsed - lastMapFrame >= 1 / 30) {
    lastMapFrame = elapsed;
    hud.updateWorldPlates(snapshot.player, snapshot.mobs, snapshot.drops,
      (x, y, z) => renderer.worldToScreen(x, y, z), elapsed,snapshot.room);
  }
  hud.sampleFrameTime(elapsedFrame);
  hud.placePinArrow(playing ? snapshot.renderPos : previewHero, (x, y, z) => renderer.worldToScreen(x, y, z));
  const hudDt=elapsed-lastHudFrame;
  if(hudDt>=1/30 || snapshot.events.length>0) {
  lastHudFrame=elapsed;
  hud.update(
    snapshot.player,
    snapshot.zone,
    snapshot.activeBoss,
    snapshot.nearbyNpc,
    snapshot.doorway,
    snapshot.doorAnchor,
    snapshot.guardAlert,
    (x, y, z) => renderer.worldToScreen(x, y, z),
    renderer.cameraController.getMode(),
    snapshot.time,
    Math.min(hudDt,.1),
  );
  }
}

requestAnimationFrame(frame);

window.addEventListener('pagehide', () => {
  if (playing) world.saveToStorage(false);
});
