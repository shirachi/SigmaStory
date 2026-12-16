import {sparkCount} from './combatBudget';
import * as THREE from 'three';
interface Spark {
  position: THREE.Vector3;
  color: THREE.Color;
  vx:number; vy:number; vz:number;
  life:number; maxLife:number; gravity:number;
}
const LIMIT=144;
export class ParticlePool {
  private readonly particles:Spark[]=[];
  private readonly free:Spark[]=[];
  private readonly matrix=new THREE.Matrix4();
  private readonly tint=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*4),4);
  private readonly cloud:THREE.InstancedMesh;
  constructor(scene:THREE.Scene){
    const geo=new THREE.BoxGeometry(.11,.11,.11);
    geo.setAttribute('color',this.tint.setUsage(THREE.DynamicDrawUsage));
    this.cloud=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}),LIMIT);
    this.cloud.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloud.frustumCulled=false;
    this.cloud.visible=false;
    scene.add(this.cloud);
  }
  get count(){return this.particles.length;}
  make(color:number):Spark{
    const p=this.free.pop()??{position:new THREE.Vector3(),color:new THREE.Color(),vx:0,vy:0,vz:0,life:0,maxLife:0,gravity:0};
    p.color.setHex(color);
    return p;
  }
  launch(p:Spark,vx:number,vy:number,vz:number,life:number,gravity=5){
    if(this.count>=LIMIT){this.free.push(p);return;}
    p.vx=vx;p.vy=vy;p.vz=vz;p.life=0;p.maxLife=life;p.gravity=gravity;
    this.particles.push(p);
  }
  spawnSpark(x:number,y:number,z:number,vx:number,vy:number,vz:number,color:number,life:number,gravity:number){
    if(this.count>=90)return;
    const p=this.make(color);
    p.position.set(x,y,z);
    this.launch(p,vx,vy,vz,life,gravity);
  }
  spawnBurst(x:number,y:number,z:number,count:number,color:number){
    count=sparkCount(count);
    for(let i=0;i<count && this.count<90;i++){
      const a=Math.PI*2*i/count+Math.random()*.5,speed=1.4+Math.random()*2;
      this.spawnSpark(x,y,z,Math.cos(a)*speed,1.6+Math.random()*2,Math.sin(a)*speed,color,.28+Math.random()*.16,5);
    }
  }
  update(dt:number){
    let live=0;
    for(const p of this.particles){
      p.life+=dt;
      if(p.life>=p.maxLife){this.free.push(p);continue;}
      p.vy-=p.gravity*dt;
      p.position.x+=p.vx*dt;p.position.y+=p.vy*dt;p.position.z+=p.vz*dt;
      const t=1-p.life/p.maxLife;
      this.cloud.setMatrixAt(live,this.matrix.makeScale(t,t,t).setPosition(p.position));
      this.tint.setXYZW(live,p.color.r,p.color.g,p.color.b,t*.85);
      this.particles[live++]=p;
    }
    this.particles.length=this.cloud.count=live;
    this.cloud.visible=live>0;
    if(live)this.cloud.instanceMatrix.needsUpdate=this.tint.needsUpdate=true;
  }
}
