import type {QuestDef} from '../sim/types';
export const ONYX_QUESTS:QuestDef[]=[
  {id:'onyx_debt',giverNpcId:'onyx_vow',title:'Bones on Borrowed Ground',minLevel:6,objectiveType:'kill',targetMob:'skeleton',requiredCount:6,rewardGold:145,rewardXp:300,
    description:'Six skeletons rose under the chapel. Break them in the Whispering Woods and listen to the bones. If you hear a seventh heartbeat, come straight back. No Sigma prayers.'},
  {id:'onyx_echo',giverNpcId:'keeper_0',title:'The Seventh Heartbeat',minLevel:6,prereqQuestId:'onyx_debt',objectiveType:'kill',targetMob:'bat',requiredCount:5,rewardGold:220,rewardXp:450,
    description:'The seventh beat came from inside the altar. Silence five bats in the woods so I can hear the words beneath their wings. I think our stone god is asking for help.'},
  {id:'onyx_oath',giverNpcId:'onyx_vow',title:'What the Mountain Swore',minLevel:6,prereqQuestId:'onyx_echo',objectiveType:'talk',requiredCount:1,rewardGold:300,rewardXp:550,rewardItems:[{itemId:'weapon_scroll_70',qty:1}],
    description:'Venn heard it too. The first Sigma swore to carry half the mountain so Onyx could sleep. Your order forgot. Take this seal and keep the watch tonight. Tomorrow we go back to being enemies.'},
];
