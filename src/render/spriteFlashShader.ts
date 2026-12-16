import * as THREE from 'three';
import type { DamageKind } from '../sim/types';

export interface FlashUniforms {
  uFlashColor: { value: THREE.Color };
  uFlashMix: { value: number };
}

const ELEMENT_FLASH_HEX: Readonly<Record<DamageKind, number>> = {
  basic: 0xfff8e7,
  skill: 0xffcf70,
  fire: 0xff7b29,
  ice: 0x7ef4ff,
  lightning: 0xc8adff,
  poison: 0x7bf1a8,
  arcane: 0xf59cff,
};

export function attachSpriteFlashShader(material: THREE.MeshBasicMaterial): FlashUniforms {
  const uniforms: FlashUniforms = {
    uFlashColor: { value: new THREE.Color(0xffffff) },
    uFlashMix: { value: 0 },
  };
  material.userData.flashUniforms = uniforms;
  material.customProgramCacheKey = () => 'sigma_sprite_flash_v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlashColor = uniforms.uFlashColor;
    shader.uniforms.uFlashMix = uniforms.uFlashMix;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uFlashColor;\nuniform float uFlashMix;',
      )
      .replace(
        '#include <alphatest_fragment>',
        '#include <alphatest_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uFlashColor, clamp(uFlashMix, 0.0, 1.0));',
      );
  };
  return uniforms;
}

export function setSpriteFlash(uniforms: FlashUniforms, colorHex: number, mixAmount: number): void {
  uniforms.uFlashColor.value.setHex(colorHex);
  uniforms.uFlashMix.value = Math.max(0, Math.min(1, mixAmount));
}

export function applyImpactFlash(uniforms: FlashUniforms, hitFlashTimer: number, kind?: DamageKind): void {
  const ratio = Math.min(1, hitFlashTimer / 0.16);
  if (ratio > 0.66) {
    setSpriteFlash(uniforms, 0xffffff, 0.76);
  } else {
    const hex = ELEMENT_FLASH_HEX[kind ?? 'basic'];
    setSpriteFlash(uniforms, hex, ratio * 0.85);
  }
}
