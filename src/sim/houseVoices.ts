import type {House} from './interiors';
import type {NpcDef} from './types';

const oddities=[
 'a left-handed teapot','a boot full of thunder','a tiny brass mayor','a singing turnip','a taxidermied cloud',
 'a clock that runs on compliments','a runaway soup dumpling','a spoon with stage fright','a spare moon','a retired treasure chest',
 'a mushroom with a law degree','a one-eyed paper dragon','a jar of last Tuesday','a pillow that predicts rain','a very polite doorbell',
 'a bell with hiccups','a three-legged bath','a sword made of toast','a wooden fish','a pocket-sized lighthouse',
 'a snail in ceremonial armor','a counterfeit sunrise','a jar of invisible jam','a sock full of starlight','a goose in a silk waistcoat'
];
const tales=[
 'I won @ in a staring contest. The referee was asleep.',
 'If anyone asks, I have never seen @. Especially the customs officer.',
 'I tried to mail @ to my aunt. It got here before I did.',
 'My wedding invitation says “bring a guest.” Would @ count?',
 'I asked for a raise. They gave me @ and every other Thursday off.',
 'Last winter I dug up @. Yesterday somebody came looking for the hole.',
 'There’s @ in my cellar. It pays rent in exact change.',
 'Apparently @ is an acceptable substitute for a passport here.',
 'I traded my best pot for @. Supper has been complicated.',
 'The innkeeper says I snore like @. How would she even know?',
 'I dreamt about @ for a week. Then it knocked.',
 'Whatever you do, never lend @ to a magician.',
 'The last contestant brought @ to the cook-off. We had to invent a prize.',
 'I keep @ by the door to deter salesmen. It attracts collectors.',
 'Do you insure adventurers? I just lost a duel to @.',
 'The school play needs @. I volunteered before I heard the whole sentence.',
 'My tailor measured me for @. I was trying to buy trousers.',
 'I asked the well for a little peace. Out came @.',
 'Yesterday the town council elected @. Best meeting we’ve ever had.',
 'Could you hold @ while I get the ladder? Don’t ask where the roof went.',
 'A fortune teller said I’d meet @. I was hoping for someone taller.',
 'I found @ beneath my pillow. I need to have a word with the tooth fairy.',
 'The court summoned @ as a witness. I’m beginning to worry.',
 'Our choir needed a bass. I brought @. Standing ovation.',
 'Nobody told me @ could inherit property. I live here on sufferance.'
];
const secrets=['charcoal','plum syrup','moon dust','hot cocoa','fermented tea','crane feathers','blue chalk','star salt','cedar oil','brass filings','snowmelt','bamboo ink','cinnamon','river pearls','moth silk','pickled garlic','lantern wax','black pepper','honey','crushed jade','ginger','copper coins','sunflower seeds','purple dye','dry rice'];
const habits=['water the roof with','tip travelling bards with','flavor the soup with','polish my shoes with','pay the rent in','feed the mailbox with','stuff my pillow with','fool the fortune teller with','train messenger bats with','seal letters with','bribe the chickens with','paint lucky numbers in','fill festival crackers with','test the wind with','settle family arguments with','lure the lost socks out with','decorate birthday cakes with','wash the windows with','sweeten bad news with','bait my fishing hook with','build tiny castles out of','pay my library fines in','mark the safe paths with','catch dreams with','season my midnight noodles with'];
export function houseVoices(houses:House[],outdoor:NpcDef[]){
  const seen=new Set(outdoor.flatMap(n=>[n.greeting,...n.lines]));
  let i=0;
  for(const h of houses)for(const n of [...(h.interiorNpc?[h.interiorNpc]:[]),...h.residents??[]]){
    const k=i++*173%625,a=k%25,b=Math.floor(k/25);
    const tale=tales[a].replace('@',oddities[b]);
    const habit='In '+h.townName+' I '+habits[(a+b)%25]+' '+secrets[b]+'.';
    if(n.id.includes('-resident-')){
      n.greeting=tale;n.lines=[habit];
      n.shirtColor='hsl('+(k*137%360)+',48%,'+(32+k%21)+'%)';
      n.accentColor='hsl('+((k*71+80)%360)+',78%,69%)';
    }
    if(n.id.startsWith('npc_cult_hostage_')&&!n.id.endsWith('leader')){
      n.greeting=['I was a baker. Try kneading dough with these claws.','The curse took my face but left my toothache.','My daughter is still waiting at the west gate.','I keep count by scratching the wall. Today I ran out of wall.','The guards play cards. I know every hand by the sound.','I tried to whistle for help. These tusks get in the way.','I have the key. The lock turned into a mouth.'][Number(n.id.slice(-1))-2];
      n.lines=['Please bring the True Sigma Trace Essence. '+habit];
    }
    if(seen.has(n.greeting))n.greeting=tale;
    seen.add(n.greeting);
    n.lines=n.lines.map(l=>{
      const text=seen.has(l)?habit:l;
      seen.add(text);return text;
    });
    n.wardrobe=k;
  }
}
