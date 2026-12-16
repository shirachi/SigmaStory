import * as T from 'three';
import {ink,models,outlined,paint,modern} from './jade';

type Lantern={x:number;y:number;z:number;floor:number;size:number;color:T.Color;gem?:T.Object3D};
const amber=new T.Color(0xff992e),jade=new T.Color(0x42ffd9),ice=new T.Color(0x7ecfff);
const limit=128;

function halo(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.1,.83],[.25,.41],[.54,.12],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const batch=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,limit*2);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;
  batch.count=0;
  return batch;
}

function sway<M extends T.Material>(source:M,time:{value:number}){
  const mat=source.clone();
  mat.onBeforeCompile=shader=>{
    shader.uniforms.breeze=time;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 pivot=instanceMatrix[3].xyz;
      float phase=pivot.x*.51+pivot.z*.33+breeze*1.86;
      float strength=min(1.,max(0.,position.y))*.065+max(0.,position.y-1.)*.026;
      transformed.x+=strength*(sin(phase)+.35*sin(phase*1.7+position.y));
      transformed.z+=strength*.48*cos(phase*.81+position.x);
    `);
  };
  return mat;
}

export class WorldMotion{
  private breeze={value:0};
  readonly leaves=sway(paint,this.breeze);
  readonly outline=sway(ink,this.breeze);
  private view=new T.Vector3();
  private lamps:Lantern[]=[];
  private lights=halo();
  private transform=new T.Object3D();
  private floor=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
  private tint=new T.Color();
  private key=new T.PointLight(0xffba54,0,4.8,1.5);
  private source?:Lantern;
  attach(scene:T.Scene){scene.add(this.lights,this.key);}

  place(group:T.Group,name:string,x:number,y:number,z:number,a:number,w:number,h:number,d:number){
    const add=(dx:number,dy:number,dz:number,size:number,color=amber,gem?:T.Object3D)=>{
      this.lamps.push({x:x+dx*w*Math.cos(a)+dz*d*Math.sin(a),y:y+dy*h,z:z+dz*d*Math.cos(a)-dx*w*Math.sin(a),floor:y,size,color,gem});
    };
    if(name==='shrine'){
      const gem=outlined(models.get('shrineHeart')!.clone()) as T.Mesh;
      gem.material=new T.MeshLambertMaterial({vertexColors:true,emissive:0x16615b});
      gem.castShadow=false;
      gem.position.set(x,y+1.72,z);
      group.add(gem);

      add(0,1.72,0,1.24,jade,gem);
    }else if(name==='lamp')add(.45,1.62,0,1.17*w);
    else if(name==='festival'){
      for(let i=-3;i<=3;i++)add(.71*i,2.21+.044*i*i,0,.74);
    }else if(name==='teaHouse'){
      for(const s of [-1,1])add(s*1.44,1.04,1.63,.91);
    }else if(name==='oakA')add(.78,1.52,.04,.82*w);
    else if(name==='Prop_crystal_lamp')add(0,1.01,0,1.05,ice);
    else if(name==='Prop_brazier')add(0,1.07,0,1.16);
    else if(name.startsWith('Biome_lantern_tree_'))add(0,1.48,0,.89*w);
  }

  update(dt:number,daylight:number,x:number,z:number,camera:T.Camera,indoors:boolean,reduced:boolean){
    if(!reduced)this.breeze.value+=dt;
    this.lights.visible=modern&&!indoors;
    if(!this.lights.visible){this.key.intensity=0;this.source=undefined;return;}
    const t=this.breeze.value,night=1-daylight;
    this.view.set(0,0,1).applyQuaternion(camera.quaternion);
    let count=0,best=5.8,nearest:Lantern|undefined;
    const matrix=this.transform;
    for(const l of this.lamps){
      if(!l.gem&&night<.005)continue;
      const dx=l.x-x,dz=l.z-z;
      const dist=dx*dx+dz*dz;
      if(dist>36*36)continue;
      const u=t+l.z+l.x*2;
      if(l.gem){
        l.gem.rotation.y=u*.61;
        l.gem.position.y=l.y+.125*Math.sin(u*1.95);
      }
      const range=Math.sqrt(dist)+(l===this.source?-.75:0);
      if(range<best){best=range;nearest=l;}
      if(count>=limit*2)continue;
      const k=(l.gem?.45+.43*night:night)*(.97+.033*Math.sin(u*4)+.026*Math.sin(u*7));
      const size=l.size;
      matrix.position.set(l.x,l.gem?.position.y??l.y,l.z);
      matrix.position.addScaledVector(this.view,.27*size);
      matrix.quaternion.copy(camera.quaternion);
      matrix.scale.setScalar(2.05*size);
      matrix.updateMatrix();
      this.lights.setMatrixAt(count,matrix.matrix);
      this.lights.setColorAt(count++,this.tint.copy(l.color).multiplyScalar(k*.94));
      matrix.position.set(l.x,l.floor+.034,l.z);
      matrix.quaternion.copy(this.floor);
      matrix.scale.setScalar(4.75*size);
      matrix.updateMatrix();
      this.lights.setMatrixAt(count,matrix.matrix);
      this.lights.setColorAt(count++,this.tint.copy(l.color).multiplyScalar(k*.36));
    }
    if(nearest!==this.source&&this.key.intensity<.06)this.source=nearest;
    const target=nearest&&this.source===nearest?night*2.85*T.MathUtils.smoothstep(5.8-best,0,3):0;
    this.key.intensity+=(target-this.key.intensity)*(1-Math.exp(-dt*12));
    if(this.source){
      const l=this.source;
      this.key.position.set(l.x,(l.gem?.position.y??l.y)-.26,l.z);
      this.key.color.copy(l.color);
    }
    this.lights.count=count;
    this.lights.instanceMatrix.needsUpdate=true;
    if(this.lights.instanceColor)this.lights.instanceColor.needsUpdate=true;
  }
}
