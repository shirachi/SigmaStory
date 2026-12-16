import {it,expect} from 'vitest';
import {storyPages} from '../../src/ui/storyPages';
import {MAIN_QUESTS} from '../../src/data/mainQuests';
import {openIceChest} from '../../src/sim/newGuests';
import {createInitialPlayer} from '../../src/sim/newPlayer';
import {tinyMap} from './helpers/tinyMap';
import {restoreJournal} from '../../src/sim/fieldJournal';
it('has an authored opening and preserves the full brief for every story quest',()=>{
  const pages=MAIN_QUESTS.map(storyPages);
  expect(new Set(pages.map(a=>a[0])).size).toBe(96);
  pages.forEach((a,i)=>expect(a.slice(1).join(' ')).toBe(MAIN_QUESTS[i].description));
});
it('remembers the opened chest and the permanent mouse',()=>{
  const p=createInitialPlayer(tinyMap(),'Warrior');
  openIceChest(p,[]);p.journal.conversations.baloney=1;
  p.journal=restoreJournal(JSON.parse(JSON.stringify(p.journal)));
  openIceChest(p,[]);
  expect(p.inventory.find(e=>e.itemId==='ring_wolfsfang')?.qty).toBe(1);
  expect(p.journal.conversations.baloney).toBe(1);
});
