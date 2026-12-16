import {tracked,matchesQuest} from '../sim/questRoute';
import {QUEST_BY_ID} from '../data/quests';
import {getQuestStatus} from '../sim/playerQuests';
import { getNpcQuestMarker } from '../sim/player';
import { MobState, NpcDef, PlayerState } from '../sim/types';
interface PlateRefs {
  root: HTMLElement;
  label: HTMLElement;
  fill: HTMLElement;
}
export class Nameplates {
  private readonly mobHudLayer: HTMLElement;
  private readonly shown=new Set<PlateRefs>();
  private readonly mobPlates = new Map<string, PlateRefs>();
  private readonly npcPlates = new Map<string, { root: HTMLElement; badge: HTMLElement }>();
  constructor(container: HTMLElement) {
    this.mobHudLayer = container.querySelector('[data-role="mob-hud-layer"]')!;
  }
  hideAll(): void {
    for(const p of this.mobPlates.values()) p.root.style.display='none';
    for(const p of this.npcPlates.values()) p.root.style.display='none';
  }
  update(
    player: Readonly<PlayerState>,
    mobs: readonly Readonly<MobState>[],
    npcs: readonly NpcDef[],
    project: (x: number, y: number, z: number) => { x: number; y: number },
  ): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const PLATE_RANGE = 34;
    const goals=[...new Set([...tracked(player),player.journal.route])].flatMap(id=>id&&getQuestStatus(player,id)==='active'?[QUEST_BY_ID[id]]:[]);
    const previous=new Set(this.shown);this.shown.clear();
    const occupied: {x:number;y:number;w:number}[]=[];
    for (const mob of mobs) {
      if (mob.isBoss) continue;
      const inRange =
        mob.alive &&
        Math.abs(mob.x - player.x) <= PLATE_RANGE &&
        Math.abs(mob.z - player.z) <= PLATE_RANGE;
      if (!inRange) {
        const existing = this.mobPlates.get(mob.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }
      let plate = this.mobPlates.get(mob.id);
      if (!plate) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="mob-name"></span><div class="mob-hp-track"><div class="mob-hp-fill"></div></div>`;
        this.mobHudLayer.appendChild(root);
        plate = {
          root,
          label: root.querySelector('.mob-name') as HTMLElement,
          fill: root.querySelector('.mob-hp-fill') as HTMLElement,
        };
        this.mobPlates.set(mob.id, plate);
      }
      const pos = project(mob.x, mob.y + mob.height + 0.55, mob.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        plate.root.style.display = 'none';
        continue;
      }
      previous.delete(plate);this.shown.add(plate);
      plate.root.style.display = 'flex';
      const relevant=goals.some(q=>matchesQuest(q,mob));
      plate.root.classList.toggle('quest-target',relevant);
      const name = (relevant?'◆ ':'')+`LV.${mob.level} ${mob.ownerId?'':mob.size+' '}${mob.name}`;
      const hp = `${mob.hp}/${mob.maxHp}`;
      const nextLabel = name+'\n'+hp;
      const w=Math.min(vw/2,Math.max(name.length,hp.length)*6.2+6);
      const x=Math.max(w,Math.min(vw-w,pos.x));
      let y=Math.max(62,pos.y);
      for(let attempt=0;attempt<4;attempt++){
        if(!occupied.some(o=>Math.abs(o.x-x)<w+o.w && Math.abs(o.y-y)<62))break;
        y=pos.y-(attempt+1)*63;
        if(y<62){y=62;break;}
      }
      occupied.push({x,y,w});
      plate.root.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
      if (plate.label.textContent !== nextLabel) plate.label.textContent = nextLabel;
      plate.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, mob.hp / mob.maxHp))})`;
    }
    for(const stale of previous)stale.root.style.display='none';
    for (const npc of npcs) {
      const inRange = Math.abs(npc.x - player.x) <= 38 && Math.abs(npc.z - player.z) <= 38;
      if (!inRange) {
        const existing = this.npcPlates.get(npc.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }
      let entry = this.npcPlates.get(npc.id);
      if (!entry) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="npc-quest-badge"></span><span class="mob-name npc">★ ${npc.name}</span>`;
        this.mobHudLayer.appendChild(root);
        entry = { root, badge: root.querySelector('.npc-quest-badge') as HTMLElement };
        this.npcPlates.set(npc.id, entry);
      }
      const pos = project(npc.x, npc.baseY + (npc.id==='lumi'?4.1:npc.id==='baloney'?(player.journal.conversations.baloney?.8:4.2):npc.plateHeight ?? 1.9), npc.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        entry.root.style.display = 'none';
      } else {
        entry.root.style.display = 'flex';
        entry.root.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
        const marker = getNpcQuestMarker(player, npc.id);
        if (marker === 'ready') {
          entry.badge.className = 'npc-quest-badge ready';
          entry.badge.textContent = '?';
        } else if (marker === 'available') {
          entry.badge.className = 'npc-quest-badge available';
          entry.badge.textContent = '!';
        } else if (marker === 'active') {
          entry.badge.className = 'npc-quest-badge active';
          entry.badge.textContent = '…';
        } else {
          entry.badge.textContent = '';
        }
      }
    }
  }
}
