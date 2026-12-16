import type { MobState } from './types';

const CELL=32;
export class Neighborhood {
  private readonly cells=new Map<number,MobState[]>();
  private readonly ticking:MobState[]=[];
  private readonly order=new Map<MobState,number>();
  private readonly nearby:MobState[]=[];
  private source?:MobState[];
  private x=Infinity;
  private z=Infinity;
  private next=0;

  query(mobs:MobState[],x:number,z:number,tick:number){
    if(mobs.length<100)return mobs;
    const refresh=Math.abs(Math.floor(x/CELL)-this.x)>1||Math.abs(Math.floor(z/CELL)-this.z)>1||mobs!==this.source||this.order.size!==mobs.length||tick>=this.next||tick<this.next-8;
    if(refresh){
      this.source=mobs;this.order.clear();this.ticking.length=0;
      for(const list of this.cells.values())list.length=0;
      for(const m of mobs){
        this.order.set(m,this.order.size);
        if(m.isBoss||m.ownerId||m.summonerId||!m.alive||m.stunTime||m.poisonTimer){
          this.ticking.push(m);continue;
        }
        const key=Math.floor(m.z/CELL)*65536+Math.floor(m.x/CELL);
        let list=this.cells.get(key);
        if(!list)this.cells.set(key,list=[]);
        list.push(m);
      }
      this.next=tick+8;
    }
    const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);
    if(refresh||cx!==this.x||cz!==this.z){
      this.x=cx;this.z=cz;
      this.nearby.length=0;
      this.nearby.push(...this.ticking);
      for(let j=cz-2;j<=cz+2;j++)for(let i=cx-2;i<=cx+2;i++){
        const list=this.cells.get(j*65536+i);
        if(list)this.nearby.push(...list);
      }
      this.nearby.sort((a,b)=>this.order.get(a)!-this.order.get(b)!);
    }
    return this.nearby;
  }
}
