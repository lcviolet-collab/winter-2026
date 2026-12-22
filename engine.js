export function normalize(input){return String(input).replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/　/g,' ').replace(/\s/gu,'').replace(/[A-Z]/g,c=>c.toLowerCase());}
export function canonical(value,kind){switch(kind){case 'normalizedText':return normalize(value);case 'optionId':return String(value);case 'unorderedIds':return [...value].sort().join('|');case 'orderedIds':return value.join('|');default:throw new Error('unsupported canonicalization');}}
export async function validate(validation,value,salt,contextId){if(validation.method==='minChars')return [...normalize(value).replace(/[\p{P}\p{S}]/gu,'')].length>=validation.minNonWhitespaceChars;if(validation.method!=='sha256')return false;const text=salt+':'+contextId+':'+(validation.canonicalization==='normalizedText'&&validation.normalization?normalizeAnswer(value,validation.normalization):canonical(value,validation.canonicalization));const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');return validation.hashes.includes(hash);}
export function buildChapters(script){return script.chapterOrder.map(id=>script.chapters.find(c=>c.id===id)).filter(Boolean);}

// Navigation history is read-only and separate from the live chapter/answer cursor.
export function createChapterHistory(){
 let entries=[],floor=0,keys=new Set();
 return {
  reset(){entries=[];floor=0;keys=new Set();},
  snapshot(){return {entries:entries.map(e=>({...e})),floor}},
  restore(saved){entries=Array.isArray(saved?.entries)?saved.entries.filter(e=>e&&e.id&&typeof e.text==='string'):[];floor=Math.min(entries.length,Math.max(0,Number(saved?.floor)||0));keys=new Set(entries.map(e=>e.id))},
  record(entry){if(!entry.text||keys.has(entry.id))return;keys.add(entry.id);entries.push({...entry});},
  sealQuestion(){floor=entries.length;},
  previous(currentStepId){return entries.slice(floor).filter(e=>e.stepId!==currentStepId||e.kind==='hint');},
  review(){return entries.map(e=>({...e}));}
 };
}
export function createTapGuard(ms=500,clock=()=>performance.now()){
 let last=-Infinity;
 return {allow(){const now=clock();if(now-last<ms)return false;last=now;return true;},reset(){last=-Infinity;}};
}

// Independent decimal wheels: modulus handles multiple swipe steps and preserves zeros.
export function turnDigit(value,delta){return String(((Number(value||0)+delta)%10+10)%10);}
export function hatLayers(target,items,selected){
 const rank={narrowBrim:0,wideBrim:0,ribbon:2,belt:2,flower:3,feather:3};
 const chosen=items.filter(i=>selected.includes(i.id)).map(i=>({path:i.image.placedPath||i.image.path,rank:rank[i.image.placeholder?.variant]??2}));
 return [...chosen,{path:target.path,rank:1}].sort((a,b)=>a.rank-b.rank).map(i=>i.path);
}

// Optional per-position captions, indexed by visual left-to-right slot order.
export function getSlotLabels(question){
 if(!Array.isArray(question.slotLabels)||!Number.isInteger(question.slotCount)||question.slotCount<1)return null;
 const labels=Array.from({length:question.slotCount},(_,i)=>typeof question.slotLabels[i]==='string'?question.slotLabels[i].trim():'');
 return labels.some(Boolean)?labels:null;
}

// Optional capabilities: legacy canonicalization stays unchanged unless requested.
export function normalizeAnswer(value,options={}) {
 return options.removePunctuation ? normalize(value).replace(/\p{P}/gu,'') : normalize(value);
}
export async function wrongFeedback(rules,value,salt,contextId,normalization){
 for(const rule of rules||[]){
  if(rule.validation && await validate({...rule.validation,normalization},value,salt,contextId))return rule;
  if(rule.placements && rule.placements.every(({slot,itemId})=>value[slot]===itemId))return rule;
 }
 return null;
}
export function placeItem(q,values,id,slot){
 const item=q.items.find(x=>x.id===id);
 if(!item||!Number.isInteger(slot)||slot<0||slot>=q.slotCount)return false;
 if(q.slotCategories?.[slot] && item.category!==q.slotCategories[slot])return false;
 const old=values.indexOf(id);if(old>=0)values[old]=null;
 values[slot]=id;return true;
}
export const countFilled=values=>Object.values(values||{}).filter(v=>String(v??'').trim()).length;
export const secondsRemaining=(deadline,now=Date.now())=>Math.max(0,Math.ceil((deadline-now)/1000));
export function alternateStep(chapter,step,alternate){
 return alternate?{...step,...chapter.alternateFlow?.replacements?.[step.stepId]}:step;
}
