import * as THREE from 'three';
import { TIDAL_SPREAD, TIDAL_WAVE_DEPTH } from '../data/items';

/** The same fan as the hit test, with a scooped face, overhanging lip and a different breaker height along its length. */
export function breaker(foam:boolean):THREE.BufferGeometry {
  const rows=foam?5:15, cols=56, pos:number[]=[], rgb:number[]=[], index:number[]=[];
  const color=new THREE.Color(), deep=new THREE.Color(0x105778), face=new THREE.Color(0x36b6be), white=new THREE.Color(0xf2ffef);
  for(let i=0;i<=cols;i++){
    const v=i/cols, side=2*v-1;
    const swell=.78+.18*Math.sin(v*13)+.09*Math.cos(v*28);
    for(let j=0;j<=rows;j++){
      const u=j/rows, t=foam?.67+.26*u:u;
      const curl=Math.sin(Math.PI*t);
      const along=1-TIDAL_WAVE_DEPTH + TIDAL_WAVE_DEPTH*(t+.22*Math.sin(t*Math.PI*2));
      const y=swell*(1.08*curl**.8 + .58*t*t) + (foam?.045+.04*Math.sin(v*54+u*4):0);
      pos.push(along,y,side*TIDAL_SPREAD*along);
      if(foam){color.copy(face).lerp(white,.62+.35*Math.sin(v*34+t*21)**2);}
      else{color.copy(deep).lerp(face,.12+.78*curl).lerp(white,.26*Math.pow(Math.max(0,Math.cos(v*46+3*t)),8)*curl);}
      rgb.push(color.r,color.g,color.b);
      if(i&&j){const k=i*(rows+1)+j;index.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1);}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.setIndex(index);return g;
}

/** Water pouring out from the wand follows the same moving front as the breaker.
 * The wider far edge dissolves into streaks behind the crest as the pressure subsides. */
export function tidalWake() {
  const mat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,
    uniforms:{run:{value:.01},spread:{value:TIDAL_SPREAD},age:{value:0},alpha:{value:1}},
    vertexShader:`
      varying vec2 uvw; uniform float run; uniform float spread;
      void main(){uvw=uv; float along=uv.x*run;
        float width=mix(.11,spread*(3.+along),smoothstep(0.,.9,uv.x));
        vec3 point=vec3(along,.07+.66*pow(1.-uv.x,3.)+.08*sin(uv.x*12.)*uv.x,(uv.y*2.-1.)*width);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
    fragmentShader:`
      varying vec2 uvw; uniform float age; uniform float alpha;
      void main(){float u=uvw.x,s=uvw.y*2.-1.;
        float strand=sin(s*25.+u*5.+sin(u*12.-age*12.)*1.3)+.42*sin(s*51.-u*9.);
        float foam=smoothstep(.90,1.39,strand);
        float edge=1.-smoothstep(.86,1.,abs(s)); float opacity=edge*(.20+.43*u+.30*foam)*alpha;
        gl_FragColor=vec4(mix(vec3(.025,.40,.56),vec3(.76,.99,.94),foam*.90+u*.08),opacity);}`});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1,24,10),mat);
  mesh.frustumCulled=false;
  return mesh;
}

const vertex=`
varying vec2 p;
void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`;
export function fireCircle(){
  const clock={value:0}, fade={value:1};
  const material=(code:string)=>new THREE.ShaderMaterial({side:THREE.DoubleSide,depthWrite:false,transparent:true,
    uniforms:{clock,fade},vertexShader:vertex,fragmentShader:`
      varying vec2 p; uniform float clock; uniform float fade;
      const float tau=6.2831853;
      void main(){`+code+`}`});
  const seal=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),material(`
    vec2 xy=p*2.-1.; float r=length(xy); float a=atan(xy.y,xy.x);
    float ring=exp(-120.*abs(r-.973))+exp(-145.*abs(r-.79));
    float cell=abs(fract(a/tau*20.+clock*.024)-.5)*2.;
    float rune=exp(-100.*abs(abs(r-.883)-.057*(1.-cell)));
    float spark=pow(max(0.,cos(a*11.-clock*2.)),8.);
    float root=pow(max(0.,1.-abs(r-.89)*5.),3.);
    float alpha=clamp(.86*ring+.88*rune+root*(.2+.28*spark),0.,1.)*fade;
    if(alpha<.012)discard; gl_FragColor=vec4(mix(vec3(.94,.16,.035),vec3(1.,.91,.47),clamp(ring+rune,0.,1.)),alpha);
  `));
  const flames=new THREE.Mesh(new THREE.CylinderGeometry(.97,.97,1,112,1,true).translate(0,.5,0),material(`
    float a=p.x*tau; float y=p.y;
    float t=clock*4.;float swirl=a*37.+sin(a*13.-t)*1.5+sin(a*8.+t)*.9-y*2.8;
    float height=.13+.55*pow(.5+.5*sin(swirl),1.7)+.22*(.5+.5*cos(a*17.-t*1.2));
    float f=clamp((height-y)*7.,0.,1.)*(1.-y*.7);
    if(f<.025)discard;
    gl_FragColor=vec4(mix(vec3(.98,.13,.018),vec3(1.,.88,.36),pow(max(0.,1.-y/height),2.)),f*fade*.83);
  `));
  const group=new THREE.Group();group.add(seal,flames);group.visible=false;
  return {group,clock,fade};
}
