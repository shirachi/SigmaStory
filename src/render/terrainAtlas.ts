import * as THREE from 'three';

type Region = readonly [number,number,number,number];

// Fixed gutters keep nearest-neighbor sampling inside each hand-drawn tile.
export function createTerrainAtlas(sources:readonly THREE.Texture[]) {
  const images=[...new Set(sources)];
  const size=44, columns=Math.ceil(Math.sqrt(images.length));
  const canvas=document.createElement('canvas');
  canvas.width=columns*size;
  canvas.height=Math.ceil(images.length/columns)*size;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled=false;
  const regions=new Map<THREE.Texture,Region>();
  for(const [index,texture] of images.entries()){
    const x=(index%columns)*size+2,y=Math.floor(index/columns)*size+2,inner=size-4;
    ctx.drawImage(texture.image,x,y,inner,inner);
    regions.set(texture,[(x+.5)/canvas.width,1-(y+inner-.5)/canvas.height,(inner-1)/canvas.width,(inner-1)/canvas.height]);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=THREE.NearestFilter;
  texture.minFilter=THREE.NearestFilter;
  texture.generateMipmaps=false;
  const material=new THREE.MeshLambertMaterial({map:texture});
  const instanced=new THREE.MeshLambertMaterial({map:texture});
  instanced.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <uv_pars_vertex>','#include <uv_pars_vertex>\nattribute vec4 atlasRect;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv = atlasRect.xy + vMapUv * atlasRect.zw;');
  };
  return {regions,material,instanced};
}

