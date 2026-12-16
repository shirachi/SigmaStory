import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { CLASS_SKILLS_TIER3 as third, CLASS_SKILLS_TIER4 as fourth } from '../../src/data/items';
import { createInitialPlayer } from '../../src/sim/newPlayer';
import { createRoomMob, stepMobs } from '../../src/sim/mobs';
import { stepSkills } from '../../src/sim/skillCast';
import { getPlayerBaseDamage, getEffectiveSkillCooldown, setPlayerJobTier, upgradeSkillLevel } from '../../src/sim/playerStats';
import { normalizeSkillTree, tierSpBudget } from '../../src/sim/progression';
import { synthesizeCue } from '../../src/audio/fourthSounds';
import { inCombatView, NOVA_AREA_SCALE, orbit, regaliaRise, REGALIA_RISE_TIME, REGALIA_STAGGER, spireField, spireLanding, inSpire, orbLanding, WYRM_COMFORT_RADIUS, WYRM_STOP_RADIUS } from '../../src/sim/fourthCombat';
import type { InputState, PlayerClass, SimEvent, SkillDef } from '../../src/sim/types';
import { fakeClock, fixedRandom, stubSaveSlot } from './helpers/determinism';
import { tinyMap } from './helpers/tinyMap';
beforeEach(()=>{fakeClock();fixedRandom(.7);stubSaveSlot();});
afterEach(()=>vi.unstubAllGlobals());

function arena(cls:PlayerClass) {
  const map=tinyMap(60,60);
  const p=createInitialPlayer(map,cls);
  p.level=60;p.jobTier=4;p.skillRanks[3]=[1,1,1,1];p.mp=p.maxMp=5000;
  const bounds={minX:0,minZ:0,maxX:60,maxZ:60};
  const make=(id:string,d:number)=>createRoomMob(id,'goblin',p.x+d,p.z,map,bounds);
  const m=make(cls,3),far=make('offscreen',25);
  for(const target of [m,far])target.maxHp=target.hp=1e8;
  const events:SimEvent[]=[];
  const tick=(slot:SkillDef['slot']|null=null)=>{
    const input={skillSlotPressed:slot,aimWorld:{x:p.x+4,z:p.z}} as InputState;
    stepSkills(p,input,map,[m,far],[],[],[],1/60,events);
  };
  function run(frames:number,slot:SkillDef['slot']|null=null){
    for(let i=0;i<frames;i++)tick(slot);
  }
  const hits=()=>events.filter(e=>e.type==='mob_hit' && e.mobId===m.id).length;
  return {map,p,m,far,tick,run,hits,events};
}

describe('final mastery',()=>{
  it('gates tier four on both Lv.60 and learning its basic, then preserves ranks and banked SP',()=>{
    const {p}=arena('Warrior');
    p.level=59;p.tierSp=tierSpBudget(60);p.skillRanks[3]=[0,0,0,0];
    expect(upgradeSkillLevel(p,4,0,[])).toBe(false);
    p.level=60;
    expect(setPlayerJobTier(p,4,[])).toBe(false);
    expect(upgradeSkillLevel(p,4,0,[],10)).toBe(true);
    expect(setPlayerJobTier(p,4,[])).toBe(true);
    const tree=normalizeSkillTree(p);
    expect(tree.skillRanks[3]).toEqual([10,0,0,0]);
    expect(tree.tierSp[3]).toBe(48);
  });
  it('strikes on Tempest timing, covers the Inferno arc and keeps going with no cooldown',()=>{
    const {run,hits,m,p}=arena('Warrior');
    expect(fourth.Warrior[0].reach).toBe(third.Warrior[1].reach);
    expect(getEffectiveSkillCooldown(fourth.Warrior[0],1)).toBe(0);
    m.x=p.x+3;m.z=p.z+5;
    run(61,0);expect(hits()).toBe(12);
  });
  it.each([false,true])('stops movement for the exact duration, boss=%s',boss=>{
    const {p,map,m,tick,run}=arena('Warrior');
    m.isBoss=boss;m.state='dash';m.vx=8;m.vz=4;
    tick(1);run(10);
    const seconds=boss?1:2;
    expect(m.stunTime).toBe(seconds);
    const start=[m.x,m.y,m.z];
    for(let n=0;n<60*seconds;n++)stepMobs([m],p,map,[],[],1/60,[]);
    expect(m.stunTime).toBeCloseTo(0);
    expect([m.x,m.y,m.z]).toEqual(start);
  });
  it('orbits five metres, grants +50% for 600 ticks and launches five distinct blades',()=>{
    const {p,tick,run,hits}=arena('Warrior');
    const base=getPlayerBaseDamage(p).max;
    tick(2);run(9);
    const effect=p.fourth!.effects[0];
    const q=orbit(p,effect,3);
    expect(Math.hypot(q.x-p.x,q.z-p.z)).toBeCloseTo(5);
    run(599);
    expect(getPlayerBaseDamage(p).max/base).toBeCloseTo(1.5,1);
    tick();expect(getPlayerBaseDamage(p).max).toBe(base);
    expect(p.fourth!.effects.map(e=>e.index)).toEqual([0,1,2,3,4]);
    run(70);expect(hits()).toBe(5);
  });
  it.each([['Warrior',16],['Archer',72],['Mage',12]] as const)('%s ultimate hits only on-screen enemies', (cls,lines)=>{
    const {p,tick,run,hits,far}=arena(cls);
    tick(3);run(32);
    if(cls==='Archer')expect(p.fourth!.effects[0].x).toBe(p.x+4);
    run(200);
    expect(hits()).toBe(lines);expect(far.hp).toBe(far.maxHp);
    expect(p.fourth!.effects).toHaveLength(0);
  });
  it('fires a sustained stream of aimed arrows',()=>{
    const {run,hits}=arena('Archer');run(61,0);expect(hits()).toBeGreaterThanOrEqual(14);
  });
  it('tracks with three venom and eight explosive fire arrows',()=>{
    const {p,m,tick,run,hits}=arena('Archer');
    tick(1);run(15);
    expect(p.fourth!.effects.filter(e=>e.kind==='hunt' && e.target===m.id)).toHaveLength(11);
    m.z+=4;run(90);expect(hits()).toBe(11);expect(m.poisonTimer).toBeGreaterThan(0);
  });
  it('moves the aerial rain with the hero, hitting beyond Skyfall range',()=>{
    const {p,m,tick,run,hits}=arena('Archer');
    m.x+=10;tick(2);run(16);expect(p.vy).toBeGreaterThan(0);p.vy=0;p.x+=6;
    run(12);expect(p.skyVolley?.x).toBe(p.x);expect(hits()).toBe(1);
  });
  it('extends and widens the beam and accelerates contact by 50%',()=>{
    expect(fourth.Mage[0].reach).toBeCloseTo(third.Mage[0].reach*1.2);
    const pulses=(tier:3|4)=>{
      const {m,p,run,hits}=arena('Mage');
      m.id='beam'+tier;p.jobTier=tier;p.skillRanks[2][0]=1;
      run(360,0);return hits();
    };
    expect(pulses(4)/pulses(3)).toBeCloseTo(1.5,1);
    const {m,p,run,hits}=arena('Mage');m.x=p.x+10.5;m.z=p.z+.62+m.radius*.6;
    run(1,0);expect(hits()).toBe(2);
  });
  it('counts one freeze per wave and holds targets in ice',()=>{
    const {m,tick,run,hits}=arena('Mage');
    tick(1);run(85);expect(hits()).toBe(3);expect(m.iceTime).toBe(2);expect(m.stunTime).toBe(2);
  });
  it('summons an independent wyrm familiar that stays grounded when camera shifts, follows the player, and breathes at foes',()=>{
    const {p,map,m,far,tick,run,hits,events}=arena('Mage');
    tick(2);run(16);const dragon=p.fourth!.effects.find(e=>e.kind==='wyrm')!;
    expect(dragon.y).toBeCloseTo(p.groundY);
    expect(Math.hypot(dragon.x-p.x,dragon.z-p.z)).toBeLessThanOrEqual(WYRM_COMFORT_RADIUS);
    const fixedPos=[dragon.x,dragon.z];
    p.x+=0.6;
    const shiftedView=[.08,0,0,0, 0,.1,0,0, -.08,0,0,0, -1.2,0,0,1];
    stepSkills(p,{skillSlotPressed:null,aimWorld:{x:p.x+4,z:p.z},combatView:shiftedView} as InputState,map,[m,far],[],[],[],1/60,events);
    expect([dragon.x,dragon.z]).toEqual(fixedPos);
    p.x+=9;
    run(120);
    expect(Math.hypot(dragon.x-p.x,dragon.z-p.z)).toBeLessThanOrEqual(WYRM_STOP_RADIUS+.6);
    expect(hits()).toBeGreaterThanOrEqual(2);
  });
});

describe('fourth job animation and audio timing',()=>{
  it('limits Starstream to 12.8 metres, with no phantom hit at the old range',()=>{
    const {m,p,tick,run,hits}=arena('Archer');
    expect(fourth.Archer[0].reach).toBe(12.8);
    m.x=p.x+14;tick(0);run(45);
    expect(hits()).toBe(0);
    m.x=p.x+12;tick(0);run(45);
    expect(hits()).toBe(3);
  });
  it('keeps the slower blade orbit level-independent, bobbing and five metres wide',()=>{
    const {p,tick,run}=arena('Warrior');
    tick(2);run(69);
    const e=p.fourth!.effects[0],q=orbit(p,e,0);
    expect(Math.atan2(q.z-p.z,q.x-p.x)).toBeCloseTo(.84);
    expect(q.y).not.toBeCloseTo(orbit(p,{...e,age:0},0).y);
    expect(Math.hypot(q.x-p.x,q.z-p.z)).toBeCloseTo(5);
  });
  it('keeps the wyrm familiar stationary near the player and smoothly tracks across distance',()=>{
    const {p,tick,run}=arena('Mage');
    tick(2);run(30);
    const dragon=p.fourth!.effects.find(e=>e.kind==='wyrm')!;
    const start=[dragon.x,dragon.z];
    run(30);
    expect([dragon.x,dragon.z]).toEqual(start);
    p.z+=10;
    run(20);
    const midDist=Math.hypot(dragon.x-p.x,dragon.z-p.z);
    expect(midDist).toBeGreaterThan(WYRM_STOP_RADIUS);
    expect(midDist).toBeLessThan(10);
    run(120);
    expect(Math.hypot(dragon.x-p.x,dragon.z-p.z)).toBeLessThanOrEqual(WYRM_STOP_RADIUS+.6);
  });
  it('expands Elemental Reign hit area by 20% beyond standard combat view',()=>{
    const {p,m,far,tick,run,hits}=arena('Mage');
    expect(NOVA_AREA_SCALE).toBeCloseTo(1.2);
    m.x=p.x+8.5;m.z=p.z-8.5;
    expect(inCombatView(p,m.x,m.y+m.height*.5,m.z,1)).toBe(false);
    expect(inCombatView(p,m.x,m.y+m.height*.5,m.z,NOVA_AREA_SCALE)).toBe(true);
    tick(3);run(240);
    expect(hits()).toBe(12);
    expect(far.hp).toBe(far.maxHp);
  });
  it('staggers Five Sovereigns rising out of the ground from 0 to 1',()=>{
    expect(regaliaRise(0,0)).toBe(0);
    expect(regaliaRise(REGALIA_STAGGER*.8,0)).toBeGreaterThan(0);
    expect(regaliaRise(REGALIA_STAGGER*.8,1)).toBe(0);
    for(let i=0;i<5;i++){
      expect(regaliaRise(i*REGALIA_STAGGER+REGALIA_RISE_TIME,i)).toBe(1);
    }
  });
  it('locks six volleys to the marker, even after the hero moves away',()=>{
    const {p,tick,run,m,hits}=arena('Archer');
    tick(3);run(46);
    const field=p.fourth!.effects[0];
    expect(field.field).toEqual(spireField());
    p.x+=20;run(150);
    expect(hits()).toBe(72);
    expect(inSpire(field,m.x,m.z)).toBe(true);
    expect(inSpire(field,p.x,p.z)).toBe(false);
    for(const aspect of [1.6,.8]){
      field.field=spireField([.1/aspect,.08,0,0,0,0,0,0,-.1/aspect,.08]);
      const sites=Array.from({length:48},(_,i)=>spireLanding(field,i));
      expect(sites.every(q=>inSpire(field,q.x,q.z))).toBe(true);
      const columns=sites.map(q=>((q.x-field.x)-(q.z-field.z))*.1/aspect);
      expect(Math.min(...columns)).toBeLessThan(-.85);
      expect(Math.max(...columns)).toBeGreaterThan(.85);
    }
  });
  it('syncs each of 36 nova impacts with a sound while retaining 12 damage ticks over 3 seconds',()=>{
    const {tick,run,events,hits}=arena('Mage');
    tick(3);run(14);
    const count=()=>events.filter(e=>e.type==='sfx' && e.sound.startsWith('m4_impact')).length;
    for(let i=0;i<36;i++){
      run(4);expect(count()).toBe(i);
      tick();expect(count()).toBe(i+1);
      expect(orbLanding(i)).toBeCloseTo((i+1)/12);
    }
    expect(hits()).toBe(12);
  });
  it('routes all twelve casts to distinct finite, non-clipping sounds',()=>{
    const fingerprints=new Set<string>();
    for(const cls of ['Archer','Mage','Warrior'] as const)for(const skill of fourth[cls]){
      const {tick,run,events}=arena(cls);
      tick(skill.slot);run(60);
      expect(events.some(e=>e.type==='sfx' && e.sound===skill.id),skill.id).toBe(true);
      const audio=synthesizeCue(skill.id);
      const peak=audio.reduce((p,n)=>Math.max(p,Math.abs(n)),0);
      expect(peak).toBeGreaterThan(.08);expect(peak).toBeLessThan(1);
      fingerprints.add(audio.slice(0,250).join(','));
    }
    expect(fingerprints.size).toBe(12);
  });
});
