import {releaseOffset} from '../../src/render/flight';
import {describe,it,expect} from 'vitest';
import {followAngle,stepPose,strideDip,strideWeight} from '../../src/render/sunrunner';

describe('Player movement',()=>{
  it('starts the fletching ahead of the archer and aligns the tip by the end of flight',()=>{
    expect(releaseOffset(0,.16)).toBeGreaterThan(1.6);
    expect(releaseOffset(.16,.16)).toBe(0);
    expect(releaseOffset(.22,1.65)).toBe(0);
  });
  it('builds from walking to sprinting at the same rate at different frame rates',()=>{
    for(const fps of [30,60,120]){
      let pace=0;
      for(let i=0;i<fps/2;i++){
        pace=strideWeight(pace,5.4,1/fps);
        if(i===fps/5-1)expect(pace).toBeCloseTo(.2/.48);
      }
      expect(pace).toBe(1);
      for(let i=0;i<fps/10;i++)pace=strideWeight(pace,0,1/fps);
      expect(pace).toBeCloseTo(1-.1/.23);
    }
  });
  it('plants the sprinting foot, then lifts both feet between steps',()=>{
    const clearance=(u:number)=>{
      const phase=u*2*Math.PI;
      const dip=strideDip(phase,1,1);
      const {hip,bend}=stepPose(phase,1,dip,1);
      return .801-dip-.427*Math.cos(hip)-.387*Math.cos(hip+bend);
    };
    for(let i=0;i<=32;i++)expect(clearance(i/100)).toBeCloseTo(0,3);
    for(const u of [.41,.91])expect(clearance(u)).toBeGreaterThan(.04);
    expect(clearance(.64)).toBeGreaterThan(.35);
  });
  it('turns across the angle boundary by the shortest arc',()=>{
    expect(followAngle(Math.PI-.1,-Math.PI+.1,.5)).toBeCloseTo(Math.PI);
  });
  it('keeps the ankle at ground height through the support phase and clears it in swing',()=>{
    for(const speed of [.25,.6,1]){
      for(let i=0;i<=64;i++){
        const phase=i*Math.PI/32;
        const dip=speed*(.011+.04*Math.cos(phase)**2);
        const {hip,bend}=stepPose(phase,speed,dip);
        const lift=.801-dip-.427*Math.cos(hip)-.387*Math.cos(hip+bend);
        if(i<=32)expect(lift).toBeCloseTo(0,3);
        else expect(lift).toBeGreaterThanOrEqual(-.00001);
        if(i===48)expect(lift).toBeCloseTo(.19*speed);
      }
    }
  });
});
