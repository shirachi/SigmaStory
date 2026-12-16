import {ITEM_BY_ID} from '../data/items';
import {eligible,grades,salvageValue} from '../sim/bagActions';
import {isItemEquipped} from '../sim/playerInventory';
import type {EquipSlot,InventoryEntry,PlayerState} from '../sim/types';
import type {HudHost} from './hudHost';
const modes=['use','favorites','locks','sell','salvage'] as const;
const captions=['Use / equip','★ Favorite','Lock','Sell','Dismantle'];
export class BagTools{
  private mode:typeof modes[number]='use';
  private query='';
  private sort='Equipped';
  private favorites=false;
  private picked=new Set<string>();
  private dialog?:HTMLDialogElement;
  private dragged='';
  close(){
    this.dialog?.close();this.picked.clear();this.mode='use';this.dragged='';
  }
  filter(p:Readonly<PlayerState>,entries:InventoryEntry[]){
    const text=this.query.trim().toLowerCase();
    return entries.filter(e=>{
      const d=ITEM_BY_ID[e.itemId];
      return (!this.favorites||p.journal.favorites?.includes(e.itemId))&&
        [d.name,d.rarity,d.category,d.classReq,d.slot].join(' ').toLowerCase().includes(text);
    }).sort((a,b)=>{
      const x=ITEM_BY_ID[a.itemId],y=ITEM_BY_ID[b.itemId];
      switch(this.sort){
        case 'Rarity':return grades.indexOf(y.rarity)-grades.indexOf(x.rarity);
        case 'Level':return y.levelReq-x.levelReq;
        case 'Class':return (x.classReq??'Universal').localeCompare(y.classReq??'Universal');
        case 'Value':return y.sellValue-x.sellValue;
        case 'Name':return x.name.localeCompare(y.name);
        default:return Number(isItemEquipped(p,y.id))-Number(isItemEquipped(p,x.id));
      }
    });
  }
  html(){
    return `<div class="bag-tools"><input type="search" class="pixel-input" placeholder="Search items or gear" aria-label="Search inventory">
      <select aria-label="Sort inventory" class="pixel-input">${['Equipped','Rarity','Level','Class','Value','Name'].map(t=>'<option '+(this.sort===t?'selected':'')+'>'+t+'</option>').join('')}</select>
      <button class="pixel-btn" aria-pressed="${this.favorites}" data-only>★ Only</button>
      <div class="bag-modes">${modes.map((m,i)=>'<button class="pixel-btn '+(m===this.mode?'primary':'')+'" data-mode="'+m+'" aria-pressed="'+(m===this.mode)+'">'+captions[i]+'</button>').join('')}</div></div>`;
  }
  footer(){
    return this.mode==='sell'||this.mode==='salvage'?
      '<button class="pixel-btn" data-all>Select eligible</button> <button class="pixel-btn primary" data-process '+(!this.picked.size?'disabled':'')+'>Review '+this.picked.size+' stacks</button>':
      this.mode==='use'?'Drag gear onto a slot · Select to equip or use':'Select an item to toggle protection. Protected stacks cannot be sold or dismantled.';
  }
  interact(id:string,host:Pick<HudHost,'callbacks'>,render:()=>void){
    if(this.mode==='use')return false;
    if(this.mode==='sell'||this.mode==='salvage'){
      if(this.picked.has(id))this.picked.delete(id);else this.picked.add(id);
    }else host.callbacks.onBag(this.mode,[id]);
    render();return true;
  }
  bind(root:HTMLElement,p:Readonly<PlayerState>,host:Pick<HudHost,'callbacks'>,render:()=>void,warn:()=>void){
    const mode=this.mode,bulk=mode==='sell'||mode==='salvage';
    const search=root.querySelector('input[type=search]') as HTMLInputElement;
    search.value=this.query;
    search.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();search.blur();}};
    search.oninput=()=>{
      this.query=search.value;this.picked.clear();const pos=search.selectionStart;
      render();const next=root.querySelector<HTMLInputElement>('input[type=search]')!;
      next.focus({preventScroll:true});next.setSelectionRange(pos,pos);
    };
    const sort=root.querySelector('select')!;
    sort.onchange=()=>{this.sort=sort.value;render();};
    root.querySelector<HTMLElement>('[data-only]')!.onclick=()=>{this.favorites=!this.favorites;this.picked.clear();render();};
    root.querySelectorAll<HTMLElement>('[data-mode]').forEach(btn=>btn.onclick=()=>{
      this.mode=btn.dataset.mode as typeof this.mode;this.picked.clear();render();
    });
    const available:string[]=[];
    root.querySelectorAll<HTMLButtonElement>('[data-bag-item]').forEach(btn=>{
      const id=btn.dataset.bagItem!,d=ITEM_BY_ID[id];
      btn.draggable=d.category==='equipment'&&mode==='use';
      btn.ondragstart=e=>{this.dragged=id;e.dataTransfer?.setData('text/plain',id);root.classList.add('bag-drag');};
      btn.ondragend=()=>{this.dragged='';root.classList.remove('bag-drag');};
      if(bulk){
        btn.disabled=!eligible(p,id,mode);
        if(!btn.disabled)available.push(id);
        btn.setAttribute('aria-pressed',String(this.picked.has(id)));
      }
      const tags=(p.journal.favorites?.includes(id)?'♥':'')+(p.journal.locks?.includes(id)?'🔒':'')+(this.picked.has(id)?'✓':'');
      if(tags){
        const tag=document.createElement('b');tag.textContent=tags;tag.className='bag-mark';btn.append(tag);
        btn.setAttribute('aria-label',d.name+' '+tags);
      }
    });
    root.querySelectorAll<HTMLElement>('[data-paperdoll-slot]').forEach(btn=>{
      const slot=btn.dataset.paperdollSlot as EquipSlot;
      const accepts=()=>this.dragged&&ITEM_BY_ID[this.dragged]?.slot===(slot.startsWith('ring')?'ring':slot);
      btn.ondragover=e=>{if(accepts()){e.preventDefault();btn.classList.add('bag-over');}};
      btn.ondragleave=()=>btn.classList.remove('bag-over');
      btn.ondrop=e=>{
        e.preventDefault();root.classList.remove('bag-drag');
        if(accepts()&&!host.callbacks.onBag('place',[this.dragged],slot))warn();
        this.dragged='';render();
      };
    });
    if(!bulk)return;
    root.querySelector<HTMLElement>('[data-all]')!.onclick=()=>{
      this.picked=new Set(this.picked.size===available.length?[]:available);render();
    };
    root.querySelector<HTMLElement>('[data-process]')!.onclick=()=>{
      const ids=available.filter(id=>this.picked.has(id));
      if(!ids.length)return;
      const dialog=this.dialog=document.createElement('dialog');
      dialog.className='pixel-panel sale-review';
      let total=0;
      const rows=ids.map(id=>{
        const qty=p.inventory.find(e=>e.itemId===id)!.qty;
        total+=qty*(mode==='sell'?ITEM_BY_ID[id].sellValue:salvageValue(id));
        return '<li>'+ITEM_BY_ID[id].name+' × '+qty+'</li>';
      });
      const verb=mode==='sell'?'Sell':'Dismantle';
      dialog.innerHTML='<h3>'+verb+' entire stacks?</h3><ul>'+rows.join('')+'</ul><p>Receive '+total+(mode==='sell'?' gold':' forge scrap')+'. This cannot be undone.</p><button class="pixel-btn" autofocus>Cancel</button> <button class="pixel-btn primary">'+verb+'</button>';
      root.querySelector('.inv-right-panel')!.append(dialog);
      dialog.onkeydown=e=>e.stopPropagation();
      dialog.onclose=()=>dialog.remove();
      dialog.querySelector('button')!.onclick=()=>dialog.close();
      dialog.querySelectorAll('button')[1].onclick=()=>{
        host.callbacks.onBag(mode,ids);this.close();render();
      };
      dialog.showModal();
    };
  }
}
