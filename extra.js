// Reusable opt-in UI for illustrated ordered slots, timed checklists and memory cards.
import {placeItem,countFilled,secondsRemaining} from './engine.js';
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
 const fmt=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 const start=b(s.startLabel,()=>{if(!data.deadline){data.deadline=Date.now()+s.durationSeconds*1000;save();refresh();}},'block');
 const collect=b(s.finishLabel,()=>{if(!data.deadline)return;data.count=countFilled(data.values);data.finished=true;save();advance(data.count)},'block');
 const hint=b('',()=>{data.hints=Math.min((data.hints||0)+1,s.hints.length);save();onHints(data.hints);renderHints()},'secondary block');
 function renderHints(){hints.replaceChildren();for(const h of s.hints.slice(0,data.hints||0))hints.append(el('b','',h.speaker),el('div','',h.text));hints.hidden=!data.hints;hint.disabled=(data.hints||0)>=s.hints.length;hint.textContent=hint.disabled?'提示已全部顯示':'我需要提示（'+(data.hints||0)+'/'+s.hints.length+'）'}
 for(const item of s.items){
  const row=el('article','checklist-entry'),lab=el('label','',item.clue);if(item.bonus)row.append(el('strong','','加碼'));
  const input=el('input');input.type='text';input.placeholder=s.inputPlaceholder;input.value=data.values[item.id]||'';input.setAttribute('aria-label',item.clue);
  input.oninput=()=>{data.values[item.id]=input.value;save();count.textContent='已填寫 '+countFilled(data.values)+' / '+s.items.length};
  lab.append(input);row.append(lab);fields.append(row);
 }
 if(s.photoReminder||s.photoTaskId)p.insertBefore(el('p','note photo-reminder',s.photoReminder||photoReminder),fields);
 p.insertBefore(start,fields);controls.append(collect,hint);renderHints();onHints(data.hints||0);
 function tick(){const secs=data.deadline?secondsRemaining(data.deadline):s.durationSeconds;clock.textContent=fmt(secs);notice.textContent=data.deadline&&secs===0?s.expiredText:'';notice.hidden=!notice.textContent;}
 function refresh(){fields.querySelectorAll('input').forEach(x=>x.disabled=!data.deadline);start.hidden=!!data.deadline;collect.disabled=!data.deadline;count.textContent='已填寫 '+countFilled(data.values)+' / '+s.items.length;tick()}
 refresh();onTick(setInterval(tick,500));
}
export function memoryReveal(s,p,{el,b,photoReminder,advance,state,onResponse}){
 const body=el('div','memory-body');p.append(body);
 let i=state.memoryIndex||0;
 function paint(){
  const card=s.cards[i];body.replaceChildren(el('p','subtle',`${i+1} / ${s.cards.length}`));
  if(card.optionalPrompt && !state['revealed'+i]){
   const inp=el('input');inp.type='text';inp.setAttribute('aria-label',card.optionalPrompt);inp.placeholder='可以留空';
   body.append(el('p','',card.optionalPrompt),inp,b('查看回憶卡',()=>{onResponse(card.id,inp.value);state['revealed'+i]=true;paint()},'block'));return;
  }
  const a=el('article','memory-card');if(card.image?.path)a.append(visual(card.image));a.append(el('h2','',card.title),el('p','',card.text));body.append(a);
  if(card.actionText){body.append(el('p','note',card.actionText));if(card.photoReminder||s.photoTaskId)body.append(el('p','note photo-reminder',card.photoReminder||photoReminder))}
  body.append(b(i===s.cards.length-1?'繼續':'下一張回憶卡',()=>{if(i===s.cards.length-1)advance();else{state.memoryIndex=++i;paint();body.scrollIntoView({block:'start'})}},'block'));
 }paint();
}
