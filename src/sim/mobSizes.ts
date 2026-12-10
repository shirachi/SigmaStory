export type MonsterSize = 'Small'|'Medium'|'Large'|'Extra Large';

export const monsterSizes = {
  Small:{scale:.76,health:.8,attack:.88,wait:1.15},
  Medium:{scale:1,health:1,attack:1,wait:1},
  Large:{scale:1.28,health:1.21,attack:1.10,wait:1.65},
  'Extra Large':{scale:1.62,health:1.43,attack:1.20,wait:2.8},
} satisfies Record<MonsterSize,{scale:number;health:number;attack:number;wait:number}>;

// Across a complete 20-spawn rotation: seven small, nine medium, three large and one XL.
const rotation:readonly MonsterSize[]=[
  'Medium','Small','Large','Medium','Small','Extra Large','Medium','Small','Medium','Large',
  'Small','Medium','Medium','Small','Large','Medium','Small','Medium','Small','Medium',
];

export function spawnSize(ordinal:number):MonsterSize {
  return rotation[ordinal%rotation.length];
}

