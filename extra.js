// Reusable opt-in UI for illustrated ordered slots, timed checklists and memory cards.
import {placeItem,countFilled,secondsRemaining,validate} from './engine.js?v=0.3.3';
import {visual} from './art.js';
export function illustratedSlots(q,area,say,state,{el,b,dragGesture}){
 const target=el('div','illustrated-target'),grid=el('div','option-grid illustrated-options');
 area.append(el('div','subtle','拖曳卡片，或先點卡片再點格子。再次點已放入的格子可取回。'),target,grid);
 const groups=q.slotGroups||[{slots:Array.from({length:q.slotCount},(_,i)=>i)}];
 const itemBy=id=>q.items.find(x=>x.id===id);
 function place(id,i){if(!placeItem(q,state.value,id,i)){say('這一格只能放對應類別的卡片。');return}state.selected=null;say('');refresh()}
 function refresh(){
  target.replaceChildren();grid.replaceChildren();
  for(const group of groups){
   const row=el('section','slot-group');
   if(group.image)row.append(visual(group.image));
   if(group.label)row.append(el('h3','',group.label));
   const cells=el('div','group-cells');cells.style.setProperty('--columns',String(group.slots.length));
   for(const i of group.slots){
    const item=itemBy(state.value[i]),cell=el('div','illustrated-cell'),btn=b('',()=>{if(btn.dataset.suppress)return;if(state.selected)place(state.selected,i);else if(item){state.value[i]=null;refresh()}else say('請先選一張卡片。')},'slot'+(item?' filled':''));
    btn.dataset.slot=String(i);btn.setAttribute('aria-label',(group.label?group.label+'・':'')+(q.slotLabels?.[i]||'第'+(i+1)+'格')+(item?'：'+item.label:''));
    if(item){btn.append(visual(item.image),el('small','',item.label));dragGesture(btn,item.id,item.label,(id,t)=>{const sl=t?.closest('[data-slot]');if(sl)place(id,Number(sl.dataset.slot))},item.image,true)}
    else btn.textContent='＋';
    cell.append(btn,el('span','slot-caption',q.slotLabels?.[i]||''));cells.append(cell);
   }row.append(cells);target.append(row);
  }
  for(const item of q.items){
   const used=state.value.includes(item.id), btn=b('',()=>{if(btn.dataset.suppress)return;state.selected=state.selected===item.id?null:item.id;refresh()},'choice');
   btn.dataset.itemId=item.id;btn.classList.toggle('selected',state.selected===item.id);btn.setAttribute('aria-pressed',String(state.selected===item.id));
   btn.append(visual(item.image),el('small','',item.label),el('span','subtle',used?'已放置':''));
   dragGesture(btn,item.id,item.label,(id,t)=>{const sl=t?.closest('[data-slot]');if(sl)place(id,Number(sl.dataset.slot))},item.image,true);grid.append(btn);
  }
 }refresh();
}
export function timedChecklist(s,p,data,{el,b,save,photoReminder,advance,onHints,onTick}){
 const clock=el('div','checklist-clock'),notice=el('p','note'),count=el('p','subtle'),fields=el('div','checklist-fields'),controls=el('div','controls'),hints=el('div','hintbox');
 p.append(el('p','',s.text),clock,notice,count,fields,controls,hints);
 const header=document.querySelector('header');if(header?.getBoundingClientRect)clock.style.top=Math.ceil(header.getBoundingClientRect().height+4)+'px';
 const countable=s.items.filter(x=>!x.unscored&&!x.photoOnly);const filled=()=>countable.filter(x=>String(data.values[x.id]??'').trim()).length;
 const fmt=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 const start=b(s.startLabel,()=>{if(!data.deadline){data.deadline=Date.now()+s.durationSeconds*1000;save();refresh();}},'block');
 const collect=b(s.finishLabel,()=>{if(!data.deadline)return;data.count=filled();data.finished=true;save();advance(data.count)},'block');
 const hint=b('',()=>{data.hints=Math.min((data.hints||0)+1,s.hints.length);save();onHints(data.hints);renderHints();hints.lastElementChild?.scrollIntoView?.({block:'start',behavior:'smooth'})},'secondary block');
 function renderHints(){hints.replaceChildren();for(const h of s.hints.slice(0,data.hints||0))hints.append(el('b','',h.speaker),el('div','',h.text));hints.hidden=!data.hints;hint.disabled=(data.hints||0)>=s.hints.length;hint.textContent=hint.disabled?'提示已全部顯示':'我需要提示（'+(data.hints||0)+'/'+s.hints.length+'）'}
 for(const item of s.items){
  const row=el('article','checklist-entry'),lab=el('label','',item.clue);if(item.bonus)row.append(el('strong','','加碼'));
  if(item.photoOnly){row.append(lab);fields.append(row);continue}
  const input=el('input');input.type='text';input.placeholder=item.optional?'店名＋喜歡的理由（可留空）':s.inputPlaceholder;input.value=data.values[item.id]||'';input.setAttribute('aria-label',item.clue);
  input.oninput=()=>{data.values[item.id]=input.value;save();count.textContent='已填寫 '+filled()+' / '+countable.length};
  lab.append(input);row.append(lab);fields.append(row);
 }
 if(s.photoReminder||s.photoTaskId)p.insertBefore(el('p','note photo-reminder',photoReminder),fields);
 p.insertBefore(start,fields);controls.append(collect,hint);renderHints();onHints(data.hints||0);
 function tick(){const secs=data.deadline?secondsRemaining(data.deadline):s.durationSeconds;clock.textContent=fmt(secs);notice.textContent=data.deadline&&secs===0?s.expiredText:'';notice.hidden=!notice.textContent;}
 function refresh(){fields.querySelectorAll('input').forEach(x=>x.disabled=!data.deadline);start.hidden=!!data.deadline;collect.disabled=!data.deadline;count.textContent='已填寫 '+filled()+' / '+countable.length;tick()}
 refresh();onTick(setInterval(tick,500));
}
export function memoryReveal(s,p,{el,b,photoReminder,checklistValues={},advance,state,onResponse}){
 const cards=s.cards.filter(c=>!c.checklistEntry||String(checklistValues[c.checklistEntry]||'').trim());
 const body=el('div','memory-body');p.append(body);
 let i=state.memoryIndex||0;
 function paint(){
  const card=cards[i];body.replaceChildren(el('p','subtle',`${i+1} / ${cards.length}`));
  if(card.optionalPrompt && !state['revealed'+i]){
   const inp=el('input');inp.type='text';inp.setAttribute('aria-label',card.optionalPrompt);inp.placeholder='可以留空';
   body.append(el('p','',card.optionalPrompt),inp,b('查看回憶卡',()=>{onResponse(card.id,inp.value);state['revealed'+i]=true;paint()},'block'));return;
  }
  const a=el('article','memory-card');if(card.image?.path){const img=visual(card.image);if(card.portraitCrop)img.classList.add('memory-portrait');a.append(img)}a.append(el('h2','',card.title),el('p','',card.text));if(card.checklistEntry)a.append(el('p','note',String(checklistValues[card.checklistEntry]||'')));body.append(a);
  if(card.actionText){body.append(el('p','note',card.actionText));if(card.photoReminder||s.photoTaskId)body.append(el('p','note photo-reminder',photoReminder))}
  body.append(b(i===cards.length-1?'繼續':'下一張回憶卡',()=>{if(i===cards.length-1)advance();else{state.memoryIndex=++i;paint();body.scrollIntoView({block:'start'})}},'block'));
 }paint();
}

// Same ordered-slot state and hash as the original 3×3 drag puzzle.
export function bowlReview(q,values){return q.slotGroups.map(g=>g.label+'＝'+g.slots.map(i=>q.items.find(x=>x.id===values[i])?.label||'—').join('＋'))}
function bowlSummary(q,values){return q.slotGroups.map(g=>g.label+'：'+g.slots.map(i=>q.items.find(x=>x.id===values[i])?.label||'？').join('／'))}
export function bowlTable(q,area,say,state,{el,b,onChange}){
 const wrap=el('div','bowl-table-wrap'),summary=el('section','bowl-review bowl-summary');
 const groups=q.slotGroups,cats=[...new Set(q.slotCategories)];
 area.append(wrap,summary);summary.setAttribute('aria-label','目前三碗');summary.setAttribute('aria-live','polite');
 function refreshSummary(){summary.replaceChildren();for(const line of bowlSummary(q,state.value))summary.append(el('p','',line));onChange()}
 const btns=[];
 for(const category of cats){
  const section=el('section','bowl-category'),table=el('div','bowl-table');
  section.append(el('h3','',category),table);
  for(const item of q.items.filter(i=>i.category===category)){
   const row=el('div','bowl-table-row'),name=el('div','bowl-item');name.append(visual(item.image),el('span','',item.label));row.append(name);
   for(const group of groups){const slot=group.slots.find(i=>q.slotCategories[i]===category);const btn=b(group.label,()=>{if(state.value[slot]===item.id){state.value[slot]=null}else placeItem(q,state.value,item.id,slot);say('');paint();},'bowl-choice');btn.dataset.itemId=item.id;btn.dataset.slot=String(slot);btn.setAttribute('aria-label',item.label+' → '+group.label);row.append(btn);btns.push({btn,item,slot})}table.append(row)
  }wrap.append(section)
 }
 function paint(){for(const {btn,item,slot} of btns){const selected=state.value[slot]===item.id;btn.classList.toggle('selected',selected);btn.setAttribute('aria-pressed',String(selected))}refreshSummary()}paint();
}
export async function deriveBowlSolution(q,salt){
 const perms=a=>a.length===0?[[]]:a.flatMap((x,i)=>perms(a.filter((_,j)=>j!==i)).map(p=>[x,...p]));
 const cats=[...new Set(q.slotCategories)],choices=cats.map(c=>perms(q.items.filter(i=>i.category===c).map(x=>x.id)));
 for(const a of choices[0])for(const b of choices[1])for(const c of choices[2]){
  const v=q.slotGroups.flatMap((_,i)=>[a[i],b[i],c[i]]);
  if(await validate(q.validation,v,salt,q.questionId))return v;
 }return null
}
