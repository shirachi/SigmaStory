import { bindPages } from './storyPages';
import {QUESTS,QUEST_BY_ID} from '../data/quests';
import {getZoneInfoAt} from '../sim/map';
import {getQuestCount,getQuestStatus} from '../sim/playerQuests';
import {questAddresses,tracked} from '../sim/questRoute';
import {PROGRESSION_BY_ID} from '../sim/zoneProgression';
import type {PlayerState,QuestDef} from '../sim/types';
import type {HudHost} from './hudHost';
import {questRewardText,questTitleHtml} from './questHtml';
const tabs=['ongoing','available','completed','locked'] as const;
const chapters=['The awakening','Embers and ice','Road of lanterns','Beyond the tide','Through the rift','The crown','Homecoming'];
const thresholds=[1,11,20,40,61,85,96];
function chapter(level:number){
  const i=thresholds.filter(n=>level>=n).length-1;
  return 'Chapter '+(i+1)+' · '+chapters[i];
}
export class QuestLog{
  private tab:typeof tabs[number]='ongoing';
  private readonly collapsed=new Set<string>();
  private readonly body:HTMLElement;
  private search='';
  constructor(root:HTMLElement,private readonly host:HudHost){
    this.body=root.querySelector('[data-role="quest-body"]')!;
  }
  turnIn(q:QuestDef){
    return '<span class="quest-reward">Talk to '+(questAddresses(this.host.map).get(q.giverNpcId)?.npc.name??'quest giver')+'</span>';
  }
  render(p:Readonly<PlayerState>){
    const addresses=questAddresses(this.host.map);
    const picks=tracked(p);
    const counts={ongoing:0,available:0,completed:0,locked:0};
    const groups=new Map<string,string[]>();
    const candidates=QUESTS.map(q=>({q,state:getQuestStatus(p,q.id)}));
    const recommended=candidates.filter(x=>x.state==='available').sort((a,b)=>Number(!!b.q.mainLine)-Number(!!a.q.mainLine)||b.q.minLevel-a.q.minLevel).slice(0,3);
    for(const entry of candidates){
      const {q,state}=entry;
      const tab=state==='ready'||state==='active'?'ongoing':state;
      counts[tab]++;
      if(tab!==this.tab)continue;
      const source=addresses.get(q.giverNpcId),at=source?.house??source?.npc;
      const zone=at?getZoneInfoAt(at.x,at.z):undefined;
      const areas=(q.objectiveZoneIds??[]).map(id=>PROGRESSION_BY_ID[id]).filter(Boolean);
      const first=areas[0];
      const region=q.mainLine?chapter(q.minLevel):first?getZoneInfoAt(first.x,first.z).region:zone?.region??'Other regions';
      const giver=source?[source.npc.name,source.house?.name,zone?.name].filter(Boolean).join(' · '):'';
      const locations=areas.filter(x=>x.name!==zone?.name).map(x=>x.name).join(' / ');
      if(![q.title,q.description,giver,locations,region,q.mainLine?'Path of Sigma':''].join(' ').toLowerCase().includes(this.search.trim().toLowerCase()))continue;
      const list=groups.get(region)??[];
      const progress=p.quests.find(x=>x.questId===q.id);
      const previous=q.prereqQuestId?QUEST_BY_ID[q.prereqQuestId]:null;
      const status=state==='locked'?'Requires Lv.'+q.minLevel+(previous?' · '+previous.title:''):
        state==='ready'?this.turnIn(q):state==='active'?getQuestCount(p,q,progress)+' / '+q.requiredCount:
        state==='completed'?'✓ Completed':(recommended.includes(entry)?'★ Recommended · ':'')+'Lv.'+q.minLevel;
      const selected=picks.includes(q.id);
      const action=tab==='ongoing'?'<button class="pixel-btn" data-track="'+q.id+'" '+(!selected&&picks.length===3?'disabled title="Untrack a quest to make room"':'')+'>'+(selected?'✓ Tracked':'Track')+'</button>':'';
      const route=tab==='available'||tab==='ongoing'?'<button class="pixel-btn primary" data-nav="'+q.id+'">'+(p.journal.route===q.id?'Stop navigation':'Navigate')+'</button>':'';
      list.push(`<article class="quest-card ${state}">
        <div class="item-card-top"><strong>${questTitleHtml(q)}</strong><span class="quest-status">${status}</span></div>
        <div class="quest-giver">${giver}</div><div class="quest-location">${locations}</div>
        ${state==='locked'?'':'<p>'+q.description+'</p><small>Rewards · '+questRewardText(q,p)+'</small>'}
        <div class="q-actions">${action}${state==='available'&&q.mainLine?'<button class="pixel-btn primary" data-start="'+q.id+'">Accept quest</button>':''}${route}</div></article>`);
      groups.set(region,list);
    }
    const shell=this.body;
    const scroll=shell.scrollTop;
    this.body.innerHTML=`<div class="tab-bar quest-tabs" role="group" aria-label="Quest status">${tabs.map(t=>`<button class="tab-btn ${t===this.tab?'active':''}" aria-pressed="${t===this.tab}" data-quest-tab="${t}">${t} (${counts[t]})</button>`).join('')}</div>
      <div class="q-tools"><input class="pixel-input" type="search" aria-label="Search quests" placeholder="Search quests, regions or people"><strong>${picks.length}/3 tracked</strong></div>
      <div class="quest-regions">${[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([name,rows])=>
        `<details class="quest-region ${name.startsWith('Chapter')?'story-band':''}" ${this.collapsed.has(this.tab+name)?'':'open'}>
        <summary><span>${name}</span><span class="quest-region-count">${rows.length}</span></summary>
        <div class="quest-region-cards">${rows.join('')}</div></details>`).join('')||'<p>No quests here. Try a different tab or search.</p>'}</div>`;
    const input=this.body.querySelector('input')!;
    input.value=this.search;
    input.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();input.blur();}};
    input.oninput=()=>{
      shell.scrollTop=0;this.search=input.value;const pos=input.selectionStart;
      this.render(p);const next=this.body.querySelector('input')!;
      next.focus({preventScroll:true});next.setSelectionRange(pos,pos);
    };
    const names=[...groups.keys()].sort((a,b)=>a.localeCompare(b));
    this.body.querySelectorAll('details').forEach((el,i)=>{
      const key=this.tab+names[i];
      el.ontoggle=()=>{if(el.isConnected){if(el.open)this.collapsed.delete(key);else this.collapsed.add(key);}};
    });
    this.body.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
      const {track,nav,questTab}=btn.dataset;
      this.host.callbacks.onUiClick();
      if(btn.dataset.start){
        this.host.callbacks.onAcceptQuest(btn.dataset.start);
        this.tab='ongoing';this.search='';this.collapsed.clear();this.render(p);shell.scrollTop=0;return;
      }
      if(questTab){this.tab=questTab as typeof this.tab;this.render(p);shell.scrollTop=0;return;}
      if(this.host.callbacks.onTrack((track??nav)!,!!nav)){
        if(nav&&p.journal.route)this.host.setModal(null);else this.render(p);
      }
    });
    bindPages(this.body,QUEST_BY_ID);
    shell.scrollTop=scroll;
  }
}
