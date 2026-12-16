import {destination,type Destination} from '../sim/questRoute';
import type {MobState} from '../sim/types';
import { GameMap, PlayerState } from '../sim/types';
import { TextCache } from './textCache';
export class PinArrow {
  private pinArrowActive = false;
  private pinTextTimer = 0;
  private pinArrowPos = '';
  private pinArrowDeg = NaN;
  private readonly pinStatus: HTMLElement;
  private readonly playerPinArrow: HTMLElement;
  private readonly playerPinChevron: SVGElement;
  private readonly playerPinDist: HTMLElement;
  private readonly text = new TextCache();
  private target:Destination|null=null;
  private next=0;
  private lastId?:string;
  private readonly marker=document.createElement('div');
  constructor(container: HTMLElement,private readonly mobs:()=>readonly Readonly<MobState>[]) {
    this.marker.className='route-door hidden';this.marker.textContent='◆ Enter';container.append(this.marker);
    this.pinStatus = container.querySelector('[data-role="pin-status"]')!;
    this.playerPinArrow = container.querySelector('[data-role="player-pin-arrow"]')!;
    this.playerPinChevron = container.querySelector<SVGElement>('[data-role="player-pin-chevron"]')!;
    this.playerPinDist = container.querySelector('[data-role="player-pin-dist"]')!;
  }
  update(
    player: Readonly<PlayerState>,
    map: GameMap,
    dialogOpen: boolean,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    dt: number,
  ): void {
    const waypoint = !player.journal.roomId && player.journal.waypoint
      ? map.fastTravelPoints.find((pt) => pt.id === player.journal.waypoint) ?? null
      : null;
    const customPin = !player.journal.roomId && !waypoint ? player.journal.customPin ?? null : null;
    this.next-=dt;
    if(this.lastId!==player.journal.route||this.next<=0){
      this.lastId=player.journal.route;
      this.target=this.lastId?destination(player,map,this.mobs()):null;
      this.next=.2;
    }
    const showDoor=!!this.target?.door&&!dialogOpen;
    this.marker.classList.toggle('hidden',!showDoor);
    if(this.target&&showDoor){
      const v=project(this.target.x,(this.target.y??0)+1.7,this.target.z);
      this.marker.style.transform='translate('+Math.round(v.x)+'px,'+Math.round(v.y)+'px) translate(-50%,-100%)';
      this.text.set(this.marker,player.journal.roomId?'◆ Exit':'◆ Enter');
    }
    const pinTarget = this.target??(waypoint
      ? { x: waypoint.x, z: waypoint.z, name: waypoint.name.split(' (')[0] }
      : customPin
        ? { x: customPin.x, z: customPin.z, name: `Pin (${Math.round(customPin.x)}, ${Math.round(customPin.z)})` }
        : null);
    const pinDist = pinTarget ? Math.round(Math.hypot(player.x - pinTarget.x, player.z - pinTarget.z)) : 0;
    const pinLabel = pinTarget ? `➤ ${pinTarget.name} · ${pinDist} m` : '';
    this.text.set(this.pinStatus, pinLabel);
    if (pinTarget && !dialogOpen && pinDist > 2) {
      const dx = pinTarget.x - player.x;
      const dz = pinTarget.z - player.z;
      const sxDir = (dx - dz) * Math.SQRT1_2;
      const syDir = (dx + dz) * Math.SQRT1_2;
      const deg = (Math.atan2(syDir, sxDir) * 180) / Math.PI;
      if (!this.pinArrowActive) {
        this.pinArrowActive = true;
        this.pinTextTimer = 1;
        this.playerPinArrow.classList.remove('hidden');
      }
      const snappedDeg = Math.round(deg / 2) * 2;
      if (snappedDeg !== this.pinArrowDeg) {
        this.pinArrowDeg = snappedDeg;
        this.playerPinChevron.style.transform = `rotate(${snappedDeg}deg)`;
      }
      this.pinTextTimer += dt;
      if (this.pinTextTimer >= 0.25) {
        this.pinTextTimer = 0;
        this.text.set(this.playerPinDist, `Navigating... ${pinDist}m`);
      }
      this.placePinArrow(player, project);
    } else if (this.pinArrowActive) {
      this.pinArrowActive = false;
      this.pinArrowPos = '';
      this.playerPinArrow.classList.add('hidden');
    }
  }
  placePinArrow(at: { x: number; y: number; z: number }, project: (x: number, y: number, z: number) => { x: number; y: number }): void {
    if (!this.pinArrowActive) return;
    const head = project(at.x, at.y + 2.38, at.z);
    const pos = `translate3d(${Math.round(head.x)}px, ${Math.round(head.y)}px, 0) translate(-50%, -100%)`;
    if (pos === this.pinArrowPos) return;
    this.pinArrowPos = pos;
    this.playerPinArrow.style.transform = pos;
  }
}
