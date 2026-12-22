import {normalize,validate,buildChapters,createChapterHistory,createTapGuard,turnDigit,hatLayers,getSlotLabels,wrongFeedback,alternateStep} from './engine.js?v=0.3.3';
import {illustratedSlots,timedChecklist,memoryReveal,bowlTable,bowlReview,deriveBowlSolution} from './extra.js?v=0.3.3';
import {draw,visual,buttonLabel} from './art.js?v=0.3.3';
import {encodeResume,decodeResume,chapterNumber,skipEligible,createRevealPoller,secretLocked} from './session.js?v=0.3.3';
console.info('冬藏 2026｜v0.3.3 R3');
const $=id=>document.getElementById(id), main=$('main'), modal=$('modal'), mc=$('modalContent');
let script,chapters,ci=0,si=0,items=new Set(),responses={},hintLog={},correct=new Set(),state={},timer=null,typing=false,previewJump=false,completedAt=null,lastPose='中';
let config={},reporter=null,team='',group=0,captainKey='',runMode='member',selection={},checklists={},countdownTimer=null,reportedEnd=new Set(),skips=0,hintOffset=0,revealPoller=null,truth=null; 
const history=createChapterHistory(), tapGuard=createTapGuard();
let checkpointKey='',storageWarn=false,undoProgress=null,secretTimer=null,secretDialog=false;
function makeCheckpoint(){const {pending,...safeState}=state;return JSON.parse(JSON.stringify({ci,si,items:[...items],responses,hintLog,correct:[...correct],state:safeState,selection,checklists,completedAt:completedAt?.toISOString(),lastPose,skips,hintOffset,reportedEnd:[...reportedEnd],history:history.snapshot()}))}
function saveCheckpoint(){if(!checkpointKey||!chapters||previewJump)return;try{localStorage.setItem(checkpointKey,JSON.stringify(makeCheckpoint()))}catch(_){storageWarn=true}}
function applyCheckpoint(d){if(!d||!Number.isInteger(d.ci)||!Number.isInteger(d.si)||!chapters[d.ci]?.steps[d.si])return false;
 ci=d.ci;si=d.si;items=new Set(d.items||[]);responses=d.responses||{};hintLog=d.hintLog||{};correct=new Set(d.correct||[]);state=d.state||{};selection=d.selection||{};checklists=d.checklists||{};completedAt=d.completedAt?new Date(d.completedAt):null;lastPose=d.lastPose||'中';skips=d.skips||0;hintOffset=d.hintOffset||0;reportedEnd=new Set(d.reportedEnd||[]);history.restore(d.history);return true}
function restoreCheckpoint(){if(!checkpointKey)return false;try{return applyCheckpoint(JSON.parse(localStorage.getItem(checkpointKey)))}catch(_){return false}}
function syncUndo(){const u=$('undoResume');if(u)u.hidden=!undoProgress}
function saveUndo(){undoProgress=makeCheckpoint();try{localStorage.setItem(checkpointKey+':undo',JSON.stringify(undoProgress))}catch(_){storageWarn=true}syncUndo()}
function loadUndo(){try{const d=JSON.parse(localStorage.getItem(checkpointKey+':undo'));if(d&&chapters[d.ci]?.steps[d.si])undoProgress=d}catch(_){}syncUndo()}
function restoreUndo(){if(!undoProgress)return;const d=undoProgress;clearTyping();tapGuard.reset();if(!applyCheckpoint(d))return;undoProgress=null;try{localStorage.removeItem(checkpointKey+':undo')}catch(_){}syncUndo();if(modal.open)modal.close();render();saveCheckpoint()}
function syncStatus(info){const status=$('syncStatus');if(!status)return;status.hidden=runMode!=='captain';if(status.hidden)return;status.textContent=!config.endpoint?'回報網址待設定・進度留存本機':info.pending?'待補送 '+info.pending+' 筆'+(info.online?'（點此重送）':'・目前離線'):info.confirmed?'隊長機・已同步 '+new Date(info.confirmed).toLocaleTimeString('zh-TW',{hour12:false,timeZone:'Asia/Taipei'}):'隊長機・等待伺服器確認';if(storageWarn)status.textContent+='｜本機儲存受限';}

const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x};
const b=(text,action,cls='')=>{let x=el('button',cls,text);x.type='button';x.onclick=action;return x};
const chapter=()=>chapters[ci],step=()=>personalizedStep(alternateStep(chapter(),chapter().steps[si],selection[chapter().id]==='alternate')),cardBy=id=>script.cards.find(c=>c.id===id);
function illustration(asset){const f=el('figure','inline-illustration');f.append(visual(asset,{useAlt:true}));if(asset.caption)f.append(el('figcaption','',asset.caption));return f}
function letterLine(letter){
 const box=el('div','letter-line');
 const claim=el('p','letter-claim');
 claim.append(el('span','','你們找到了一個字：「'),el('strong','letter-character',letter),el('span','','」。'));
 box.append(claim,el('p','letter-return','回到出發點，它會派上用場。'));
 return box;
}
// Keep the last four meaningful characters and their closing punctuation together.
 // This also prevents two-character widows on browsers without text-wrap balancing.
function evidenceQuote(text){
 const quote=el('blockquote');
 for(const [i,line] of String(text).split('\n').entries()){
  if(i)quote.append('\n');
  const para=el('span','evidence-paragraph'),chars=Array.from(line);
  let start=chars.length,count=0;
  while(start>0&&count<4){if(/[\p{L}\p{N}]/u.test(chars[--start]))count++}
  para.append(chars.slice(0,start).join(''),el('span','evidence-tail',chars.slice(start).join('')));
  quote.append(para)
 }
 return quote
}
function personalizedStep(s){const x=s.responseVariant;if(x&&x.containsAny.some(a=>String(responses[x.key]||'').includes(a)))return {...s,text:x.text};return s}
function clearTyping(){if(timer)clearInterval(timer);timer=null;typing=false}

function advance(){clearTyping();if(si+1<chapter().steps.length)si++;else if(ci+1<chapters.length){const done=chapter();for(let id of done.cardsOnComplete||[])items.add(id);ci++;si=0;history.reset();}else return;state={};render();}

function scrollTop(){window.scrollTo(0,0);}
function updateHeader(){const c=chapter();$('progressTitle').textContent=c.title;$('progressBar').setAttribute('aria-valuemin','0');$('progressBar').setAttribute('aria-valuemax',String(chapters.length));$('progressBar').setAttribute('aria-valuenow',String(ci+1));$('progressBar').firstElementChild.style.width=((ci+1)/chapters.length*100)+'%';$('bagCount').textContent=items.size;$('version').textContent='引擎 v0.3.3 R3｜劇本 v'+script.contentVersion;updateHistoryControls();}
function panel(title,eyebrow){const p=el('section','panel');if(eyebrow)p.append(el('div','eyebrow',eyebrow));if(title)p.append(el('h1','',title));main.append(p);return p;}
function next(p,label='下一步'){const shownAt=performance.now();const n=b(label,()=>{if(modal.open||n.disabled||!tapGuard.allow())return;n.disabled=true;n.classList.add('pressed-next');n.setAttribute('aria-busy','true');if(matchMedia('(prefers-reduced-motion: reduce)').matches)advance();else setTimeout(()=>{if(n.isConnected&&!modal.open)advance();else if(n.isConnected){n.disabled=false;n.classList.remove('pressed-next');n.setAttribute('aria-busy','false')}},Math.max(180,p.querySelectorAll('.reveal-glyph').length?500+(p.querySelectorAll('.reveal-glyph').length-1)*85-(performance.now()-shownAt):0))},'block');p.append(n)}
function stage(s,{portrait=true}={}){const st=el('div','stage');const activeBackground=(selection[chapter().id]==='alternate'?chapter().alternateFlow?.background:undefined)||chapter().background;const placeholder=activeBackground?.placeholder;const color=placeholder?.kind==='plainColor'&&typeof placeholder.color==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(placeholder.color)?placeholder.color:null;if(color){st.classList.add('stage-plain-placeholder');st.style.setProperty('--stage-placeholder-color',color)}const bgPath=activeBackground?.path||(!color?chapter().background?.path||'assets/zhen/backgrounds/preview-street.webp':null);if(bgPath){const bg=new Image();bg.className='stage-bg';bg.alt='';bg.onerror=()=>bg.remove();st.append(bg);bg.src=bgPath;}let loc=selection[chapter().id]==='alternate'?(chapter().alternateFlow.location||chapter().location):chapter().location;if(loc)st.append(el('div','stage-location',loc));if(!portrait){st.classList.add('ending-stage');main.append(st);return st}let pos=s.position||lastPose;lastPose=pos;const wrap=el('div','portrait-wrap '+({左:'left',右:'right'}[pos]||''));const im=new Image();im.className='portrait';im.alt=script.npc.name;const expr=s.expression||'平常',fallback={'感動':['想起來','平常'],'困惑':['平常'],'想起來':['平常'],'平常':[]};const exprs=[...new Set([expr,...(fallback[expr]||['平常']),'平常'])];const available=exprs.map(x=>script.npc.portraits[x]?.path).filter(Boolean);let pi=0;im.onerror=()=>{pi++;if(pi<available.length)im.src=available[pi];else im.remove()};if(available.length)im.src=available[0];wrap.append(im);st.append(wrap);main.append(st);return st}
function dialogue(s){const st=stage(s);let p=el('section','story');if(s.illustration){st.classList.add('stage-with-illustration');const art=illustration(s.illustration);art.classList.add('dialogue-illustration');main.append(art);p.classList.add('illustrated-story')}p.append(el('div','nameplate',s.speaker));const t=el('div','dialogue-text');p.append(t);const row=el('div','next-row');const help=el('span','tap-help','點畫面可快轉');const n=b('下一句',handle);row.append(help,n);p.append(row);main.append(p);let chars=Array.from(s.text),idx=0;function complete(){clearTyping();t.textContent=s.text;help.textContent='點畫面繼續';n.textContent='下一句'}
function handle(){if(modal.open||!tapGuard.allow())return;if(typing)complete();else advance()};p.addEventListener('click',e=>{if(!e.target.closest('button'))handle()});st.onclick=handle;if(matchMedia('(prefers-reduced-motion: reduce)').matches){complete()}else{typing=true;n.textContent='下一句';help.textContent='點擊顯示整句';timer=setInterval(()=>{idx=Math.min(chars.length,idx+1);t.textContent=chars.slice(0,idx).join('');if(idx>=chars.length)complete();},24)}}
function cardNode(card,allowFlip=true){
 const n=el('article','item-card'),face=el('div','card-face');n.append(face);
 const val=card.responseKey&&responses[card.responseKey];let flipped=false;
 function paint(){face.replaceChildren();face.dataset.face=flipped?'back':'front';
  if(flipped){face.append(el('div','back',card.backText),el('h3','',card.title));}
  else{const art=visual(card.image);art.classList.add('mini-art');face.append(art,el('h3','',card.title));if(val)face.append(el('div','writing',val));}}
 paint();
 if(card.backText&&allowFlip){const button=b('翻看背面',()=>{flipped=!flipped;paint();button.textContent=flipped?'翻回正面':'翻看背面';button.setAttribute('aria-pressed',String(flipped))},'secondary');button.setAttribute('aria-pressed','false');n.append(button)}
 return n;
}
function backpack(ids=[...items],showBack=false){mc.replaceChildren(el('h2','','我的背包'));if(!ids.length)mc.append(el('p','','還沒有收集到道具。'));else{const box=el('div','cards');for(let id of ids){let card=cardBy(id);if(card){const n=cardNode(card);if(showBack&&card.backText)n.lastElementChild.click();box.append(n)}}mc.append(box);}if(!modal.open)modal.showModal()}

$('bagButton').onclick=()=>backpack();$('closeModal').onclick=()=>modal.close();modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
function updateHistoryControls(){
 const ready=!!script&&!!chapters?.length;
 $('previousButton').disabled=!ready||history.previous(step().stepId).length===0;
 $('reviewButton').disabled=!ready||history.review().length===0;
}
function recordStep(s){
 const labels={dialogue:s.speaker,system:'系統提示',navigation:'前往指引',fieldAction:'現地任務',observation:'自由觀察',photoTask:'拍照任務'};
 if(labels[s.type]&&s.text)history.record({id:s.stepId,stepId:s.stepId,kind:s.type,label:labels[s.type],text:s.type==='photoTask'?(s.text+'\n'+photoReminder()):s.revealText?s.text+'\n'+s.revealText:s.text});
 if(s.type==='observation'&&s.dialogue?.text)history.record({id:s.stepId+':dialogue',stepId:s.stepId,kind:'dialogue',label:s.dialogue.speaker,text:s.dialogue.text});
}
function historyEntry(entry){
 const card=el('article','history-entry');card.append(el('div','history-label',entry.label),el('p','',entry.text));return card;
}
function showPrevious(){
 const list=history.previous(step().stepId);if(!list.length)return;
 let i=list.length-1;
 function paint(){
  mc.replaceChildren(el('h2','','上一句'),el('p','muted','回看不會改變目前遊戲進度。'),historyEntry(list[i]));
  const row=el('div','history-nav');
  const prev=b('上一句',()=>{if(i>0){i--;paint()}},'secondary');
  prev.disabled=i===0;
  const next=b(i===list.length-1?'回到目前進度':'下一句',()=>{if(i===list.length-1)modal.close();else{i++;paint()}});
  row.append(prev,next);mc.append(row);
  if(i===0)mc.append(el('p','history-boundary','已到本題回看起點。'));
  modal.scrollTop=0;
 }
 paint();$('closeModal').textContent='關閉回看';if(!modal.open)modal.showModal();
}
function showReview(){
 const entries=history.review();if(!entries.length)return;
 const list=el('div','review-list');
 for(const entry of entries)list.append(historyEntry(entry));
 mc.replaceChildren(el('h2','','本章回顧'),el('p','muted',chapter().title),list);
 $('closeModal').textContent='回到目前進度';if(!modal.open)modal.showModal();modal.scrollTop=0;
}
$('previousButton').onclick=showPrevious;$('reviewButton').onclick=showReview;
function syncResumeViewport(){if(!modal.open||!modal.classList.contains('resume-modal'))return;const v=window.visualViewport;if(v){modal.style.setProperty('--modal-visible-height',v.height+'px');modal.style.setProperty('--modal-visible-top',v.offsetTop+'px')}const input=mc.querySelector('input');if(input&&document.activeElement===input)input.scrollIntoView?.({block:'nearest',behavior:'auto'})}
window.visualViewport?.addEventListener('resize',syncResumeViewport);window.visualViewport?.addEventListener('scroll',syncResumeViewport);
modal.addEventListener('close',()=>{$('closeModal').textContent='關閉';modal.classList.remove('resume-modal');mc.querySelector('.help-copy-retry')?.remove();secretDialog=false;clearTimeout(secretTimer)});
function render(){clearTyping();if(countdownTimer)clearInterval(countdownTimer);countdownTimer=null;main.replaceChildren();scrollTop();const s=step();if(!s)return;reportEntry();saveCheckpoint();
 const flow=chapter().alternateFlow;
 if(flow&&s.stepId===flow.triggerStepId&&!selection[chapter().id]){updateHeader();const p=panel(flow.prompt);for(const [key,label] of [['normal',flow.normalLabel],['alternate',flow.alternateLabel]])p.append(b(label,()=>{selection[chapter().id]=key;render()},'block'));return}
 recordStep(s);updateHeader();
 if(s.type==='timedChecklist'){const p=panel(s.title);const data=loadChecklist(s);timedChecklist(s,p,data,{el,b,save:()=>saveChecklist(s,data),photoReminder:photoReminder(),advance:count=>{data.count=count;advance()},onHints:n=>{hintLog[s.stepId]=n;saveCheckpoint()},onTick:t=>countdownTimer=t});return}
 if(s.type==='memoryReveal'){const p=panel(s.title);memoryReveal(s,p,{el,b,photoReminder:photoReminder(),checklistValues:checklists[chapter().steps.find(x=>x.type==='timedChecklist')?.stepId]?.values||{},advance,state,onResponse:(id,value)=>{responses[s.stepId+':'+id]=value.trim()}});return}
 if(s.type==='dialogue'){dialogue(s);return}
 if(s.type==='question'){question(s);return}
 if(s.type==='awardCard'){items.add(s.cardId);saveCheckpoint();updateHeader();let p=panel('獲得道具','收進背包');let a=el('div','award');a.append(cardNode(cardBy(s.cardId)));p.append(a);next(p,'收下，繼續');return}
 if(s.type==='showBackpack'){const p=panel('翻看道具卡','背包');p.append(el('p','',s.text));const cs=el('div','cards');for(let id of s.cardIds){let card=cardBy(id);if(card&&items.has(id)){let n=cardNode(card);n.lastElementChild.click();cs.append(n)}}p.append(cs);next(p);return}
 if(s.type==='photoTask'){const p=panel('拍照任務');p.append(el('div','photo-header','📷'),el('p','',s.text),el('p','note photo-reminder',photoReminder()));next(p,'繼續');return}
 if(s.type==='system'&&s.revealText){const p=panel('');p.append(el('p','reveal-caption',s.text));const card=el('div','evidence reveal-card');const rt=el('h1','reveal-text');if(script.routeId==='zhen'){const chars=Array.from(s.revealText);for(const [i,c] of chars.entries()){const span=el('span','reveal-glyph',c);span.style.setProperty('--delay',String((chars.length-1-i)*85)+'ms');rt.append(span)}}else rt.textContent=s.revealText;card.append(rt);p.append(card);next(p,'繼續');return}
 if(s.type==='observation'){const p=panel('自由觀察');p.append(el('p','',s.text));if(s.dialogue){const qb=el('div','hintbox');qb.append(el('b','',s.dialogue.speaker),el('div','',s.dialogue.text));p.append(qb);}next(p,'繼續');return}
 if(s.type==='collectionReveal'){let col=script.collections.find(x=>x.id===s.collectionId);const p=panel(col.title,'道具集合');p.append(el('p','',col.label));const cs=el('div','cards');for(let id of col.requiresCardIds){if(items.has(id))cs.append(cardNode(cardBy(id),false));}p.append(cs);next(p);return}
 if(s.type==='ending'){const isPerfect=s.status==='perfect';if(!isPerfect&&chapter().background)stage(s,{portrait:false});const p=panel(isPerfect?'完美過關':s.title,isPerfect?'彩蛋完成':'正常過關');p.classList.add('ending');if(s.paragraphs)for(let t of s.paragraphs)p.append(el('p','',t));if(!isPerfect&&s.letter)p.append(letterLine(s.letter));if(isPerfect){const all=chapter().steps.filter(x=>x.type==='question').every(q=>correct.has(q.questionId));if(!all){p.append(el('p','','尚未完成全部彩蛋題。'));return}completedAt=new Date();reportEnding('perfect');p.append(el('p','','彩蛋題全部答對！'));next(p,'查看封印的證據卡')}else{reportEnding('normal');next(p,s.nextButton?.label||'繼續')}return}
 if(s.type==='sealedEvidence'){
  const e=script.evidence,p=panel(e.title,'完美過關');p.classList.add('sealed-panel');
  const card=el('div','evidence sealed-evidence evidence-route-'+script.routeId),content=el('div','sealed-content');
  const art=visual(e.image,{useAlt:true});art.classList.add('evidence-photo');content.append(art);
  if(e.quote?.trim())content.append(evidenceQuote(e.quote));
  const nonDialogueTrace=script.routeId==='long';
  if(e.schoolTrace?.trim()&&!nonDialogueTrace)content.append(evidenceQuote(e.schoolTrace));
  card.append(content);
  const info=el('div','sealed-info');
  if(e.letter)info.append(letterLine(e.letter));
  if(nonDialogueTrace&&e.schoolTrace?.trim())info.append(el('p','evidence-trace',e.schoolTrace));
  if(e.physicalNote)info.append(el('p','physical-note',e.physicalNote));
  info.append(el('p','seal-copy',e.sealText));
  p.append(card,info);return
 }
 const title={system:'任務提示',navigation:'前往下一站',fieldAction:'現地任務'}[s.type]||'任務提示';const p=panel(title);if(s.textLayout)appendSections(p,s.textLayout);else p.append(el('p','',s.text||''));next(p,s.type==='navigation'?'已抵達，繼續':'繼續');
}
function appendSections(parent,sections){
 const box=el('div','structured-copy');for(const section of sections){const block=el('section','copy-section');
 if(section.heading)block.append(el('h2','copy-heading',section.heading));
 for(const [key,tag] of [['steps','ol'],['bullets','ul']])if(section[key]){const list=el(tag,'copy-list');for(const item of section[key])list.append(el('li','',item));block.append(list)}
 if(section.text)block.append(el('p','',section.text));if(section.warning)block.append(el('p','copy-warning',section.warning));box.append(block)
 }parent.append(box);
}
function question(q){const p=panel('',chapter().kind==='bonus'?'彩蛋題':'解謎');p.classList.add('question');if(q.questionType==='dial')p.classList.add('dial-question');const isBowl=q.presentation==='bowlTable';if(isBowl)p.classList.add('bowl-question');const layout=state.alternate?null:q.promptLayout;const heading=el('h1','',state.alternate?q.alternatePrompt.text:layout?.title||q.prompt);p.append(heading);if(layout)appendSections(p,layout.sections);if(q.illustration)p.append(illustration(q.illustration));if(q.reviewQuestionId)appendBowlReview(q,p);if(q.clues?.length){const cs=el(isBowl?'details':'div','question-clues'+(isBowl?' bowl-clues':''));if(isBowl)cs.append(el('summary','','琴姨說過的話（點開看）'));for(const clue of q.clues)cs.append(el('p','',clue));p.append(cs)}let answerArea=el('div','answer');p.append(answerArea);let feedback=el('div','feedback');feedback.setAttribute('role','status');let hints=el('div','');let skipArea=el('div','controls');let controls=el('div','controls question-actions');if(q.questionType==='dial')p.append(feedback,hints,skipArea,controls);else p.append(feedback,controls,hints,skipArea);
 if(state.value===undefined){state.value=q.questionType==='dial'?Array(q.digits).fill('0'):q.questionType==='drag'?(q.interactionMode==='orderedSlots'?Array(q.slotCount).fill(null):[]):''}if(!state.revealed)state.revealed=0;
 function say(t){feedback.textContent=t;feedback.classList.remove('success')}
 const questionState=state;
 const submit=b('確認答案',async()=>{
  if(state!==questionState||questionState.pending)return;
  const val=Array.isArray(questionState.value)?[...questionState.value]:questionState.value;
  const empty=q.questionType==='drag'?(q.interactionMode==='set'?val.length!==q.requiredCount:val.some(x=>!x)):q.questionType==='select'?!val:q.questionType==='dial'?val.some(x=>!/^\d$/.test(x)):q.validation.method==='minChars'?!normalize(val).replace(/[\p{P}\p{S}]/gu,''):!normalize(val);
  if(empty){say(q.validation.method==='minChars'?'隨便寫一點也可以喔！':q.questionType==='drag'?'請先完成放置。':'請先填寫或選擇答案。');return}
  questionState.pending=true;submit.disabled=true;
  try{
   const pass=await validate(q.validation,q.questionType==='dial'?val.join(''):val,script.answerValidation.salt,q.questionId);
   if(state!==questionState)return;
   if(pass){if(q.presentation==='bowlTable')responses[q.questionId]=val;history.sealQuestion();if(modal.open)modal.close();correct.add(q.questionId);if(q.saveResponse)responses[q.saveResponse.key]=String(val).trim();if(chapter().kind==='bonus'&&chapter().steps.filter(x=>x.type==='question').every(x=>correct.has(x.questionId)))reportEnding('perfect');advance();return}
   const custom=await wrongFeedback(q.incorrectFeedback,q.questionType==='dial'?val.join(''):val,script.answerValidation.salt,q.questionId,q.validation.normalization);if(state!==questionState)return;const reaction=custom||q.defaultIncorrectFeedback;say(reaction?(reaction.speaker?reaction.speaker+'：':'')+reaction.text:'再試一次');
  }catch(e){if(state===questionState)say('答案比對暫時無法使用，請重新試一次。')}
  finally{questionState.pending=false;submit.disabled=q.presentation==='bowlTable'&&questionState.value.some(x=>!x)}
 },'block');
 function updateHints(){hints.replaceChildren();if(state.revealed){const box=el('div','hintbox');for(let [i,hint] of q.hints.slice(0,state.revealed).entries()){const item=el('section','hint-entry');item.setAttribute('aria-label','第 '+(i+1)+' 段提示');item.append(el('b','',hint.speaker),el('div','',hint.text));if(i===state.revealed-1&&skipEligible(chapter(),q,state.revealed))item.append(el('p','skip-notice','下方可以輸入跳關碼'));box.append(item)}hints.append(box)}hintBtn.disabled=state.revealed>=q.hints.length;hintBtn.textContent=q.hints.length===0?'本題沒有提示':state.revealed>=q.hints.length?'提示已全部顯示':`我需要提示（${state.revealed}/${q.hints.length}）`;skipArea.replaceChildren();if(skipEligible(chapter(),q,state.revealed)){skipArea.append(b('複製求助資訊',showHelp,'block secondary'));const skip=el('input');skip.type='text';skip.inputMode='numeric';skip.placeholder='輸入跳關碼';skip.autocomplete='off';skip.setAttribute('aria-label','跳關碼');skipArea.append(skip,b('確認跳關碼',async()=>{if(state!==questionState||questionState.pending)return;questionState.pending=true;const skipConfig=chapter().skip;try{const pass=await validate(skipConfig.validation,skip.value,script.answerValidation.salt,skipConfig.contextId);if(state!==questionState)return;if(pass){skips++;history.sealQuestion();correct.add(q.questionId);if(modal.open)modal.close();advance()}else say('跳關碼不正確。')}catch(e){if(state===questionState)say('跳關碼比對暫時無法使用，請重新試一次。')}finally{questionState.pending=false}},'block secondary'))}}
 function reveal(){const before=state.revealed;if(state.revealed<q.hints.length){state.revealed++;hintLog[q.questionId]=state.revealed;const h=q.hints[state.revealed-1];history.record({id:q.questionId+':hint:'+state.revealed,stepId:q.stepId,kind:'hint',label:h.speaker+'・提示 '+state.revealed,text:h.text});updateHistoryControls();saveCheckpoint()}updateHints();if(state.revealed>before){const newest=hints.querySelectorAll('.hint-entry');newest[newest.length-1]?.scrollIntoView?.({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}}
 const hintBtn=b('我需要提示',reveal,'secondary block');controls.append(submit,hintBtn);updateHints();
 if(q.questionType==='input'){let inp=el(q.inputMode==='free'?'textarea':'input');if(inp.tagName==='INPUT')inp.type='text';inp.placeholder=q.inputMode==='free'?'請輸入你的回答':'請輸入答案';inp.value=state.value;inp.autocomplete='off';inp.setAttribute('aria-label','答案');inp.addEventListener('input',()=>state.value=inp.value);inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&inp.tagName==='INPUT'&&!e.isComposing){e.preventDefault();submit.click()}});answerArea.append(inp);if(q.alternatePrompt){let alt=b(state.alternate?'返回原題':q.alternatePrompt.label,()=>{state.alternate=!state.alternate;heading.textContent=state.alternate?q.alternatePrompt.text:q.prompt;alt.textContent=state.alternate?'返回原題':q.alternatePrompt.label},'secondary');answerArea.append(alt)}}
 else if(q.questionType==='dial'){
  const frame=el('div','dial-frame'+(q.digits>=4?' dial-wide':'')),d=el('div','dial');
  for(let i=0;i<q.digits;i++){
   const w=el('div','wheel'),n=el('input');n.type='text';n.inputMode='numeric';n.maxLength=1;n.value=state.value[i];n.setAttribute('aria-label',`第${i+1}位數字`);
   function turn(delta){state.value[i]=turnDigit(state.value[i],delta);n.value=state.value[i]}
   n.oninput=()=>{n.value=normalize(n.value).replace(/\D/g,'').slice(-1);state.value[i]=n.value};n.onfocus=()=>n.select();
   n.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();turn(e.key==='ArrowUp'?1:-1)}});
   const up=b('▲',()=>turn(1));up.setAttribute('aria-label',`第${i+1}位加一`);const down=b('▼',()=>turn(-1));down.setAttribute('aria-label',`第${i+1}位減一`);
   // Gesture capture is scoped to the digit; adjacent wheels and the decorative frame are unaffected.
   let gesture=null,suppressUntil=0;
   n.addEventListener('pointerdown',e=>{if(e.button!==0)return;gesture={id:e.pointerId,y:e.clientY};n.setPointerCapture(e.pointerId)});
   n.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dy=gesture.y-e.clientY;gesture=null;if(Math.abs(dy)>=18){turn(Math.sign(dy)*Math.max(1,Math.round(Math.abs(dy)/32)));suppressUntil=performance.now()+450;n.blur();e.preventDefault()}});
   n.addEventListener('pointercancel',()=>gesture=null);
   n.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();n.blur()}});
   w.append(up,n,down);d.append(w)
  }frame.append(d);answerArea.append(frame,el('p','subtle dial-instruction','上下滑動數字，或按箭頭調整。'))
 }
 else if(q.questionType==='select'){if(q.flipReveal){let f=el('div','flip-card');let holder=el('div','flip-visual');const revealArt=()=>{const asset=q.flipReveal.image,full=!!state.flipped;return visual(full&&asset.fullPath?{...asset,path:asset.fullPath}:asset,{forcePlaceholder:full&&!asset.fullPath,full})};holder.append(revealArt());let flip=b(state.flipped?'翻回去':q.flipReveal.label,()=>{state.flipped=!state.flipped;holder.replaceChildren(revealArt());flip.textContent=state.flipped?'翻回去':q.flipReveal.label},'secondary');f.append(holder,flip);answerArea.append(f)}const grid=el('div','option-grid'+(q.options.length===4?' two':''));let btns=[];q.options.forEach((o,i)=>{let btn=b('',()=>{state.value=o.id;btns.forEach(([x,id])=>{x.classList.toggle('selected',id===o.id);x.setAttribute('aria-pressed',String(id===o.id))})},'choice');btn.dataset.optionId=o.id;btn.append(visual(o.image),el('small','','選項 '+(i+1)));btn.setAttribute('aria-label',`選項 ${i+1}：${buttonLabel(o)}`);btn.setAttribute('aria-pressed',String(state.value===o.id));if(state.value===o.id)btn.classList.add('selected');grid.append(btn);btns.push([btn,o.id])});answerArea.append(grid)}
 else if(q.questionType==='drag'){if(q.presentation==='bowlTable')bowlTable(q,answerArea,say,state,{el,b,onChange:()=>{submit.disabled=state.value.some(x=>!x);saveCheckpoint()}});else if(q.interactionMode==='set')hat(q,answerArea,say);else if(q.itemPresentation==='illustrated')illustratedSlots(q,answerArea,say,state,{el,b,dragGesture});else slots(q,answerArea,say)}
}
async function appendBowlReview(q,p){
 const source=chapter().steps.find(s=>s.questionId===q.reviewQuestionId);if(!source)return;const box=el('div','bowl-review');box.append(el('h3','','剛剛排好的三碗'));p.append(box);
 // Use the validated previous arrangement when present; resume/skip derive solely from the existing hashed check, never a public answer table.
 let result=responses[source.questionId];if(!Array.isArray(result)||!await validate(source.validation,result,script.answerValidation.salt,source.questionId))result=await deriveBowlSolution(source,script.answerValidation.salt);
 if(result&&correct.has(source.questionId))for(const line of bowlReview(source,result))box.append(el('p','',line));
}
function dragGesture(btn,id,label,onDrop,asset,autoScroll=false){
 btn.classList.add('drag-source');btn.draggable=false;btn.addEventListener('dragstart',e=>e.preventDefault());
 let start=null,ghost=null,moved=false;
 function cleanup(){if(ghost)ghost.remove();ghost=null;start=null;btn.classList.remove('lift')}
 btn.addEventListener('pointerdown',e=>{if(e.button!==0||start)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};moved=false;try{btn.setPointerCapture(e.pointerId)}catch(_){}});
 btn.addEventListener('pointermove',e=>{if(!start||start.id!==e.pointerId)return;if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8){moved=true;ghost=el('div','drag-ghost');if(asset)ghost.append(visual(asset));ghost.append(el('span','',label));document.body.append(ghost);btn.classList.add('lift')}if(ghost){e.preventDefault();ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'}});
 btn.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;if(moved){e.preventDefault();btn.dataset.suppress='1';const target=document.elementFromPoint(e.clientX,e.clientY);onDrop(id,target);setTimeout(()=>delete btn.dataset.suppress,300)}cleanup()});
 btn.addEventListener('pointercancel',cleanup);btn.addEventListener('lostpointercapture',cleanup);
}
function hat(q,area,say){const target=el('div','hat-target');const grid=el('div','option-grid hat-options');area.append(el('div','subtle','拖到帽子上，或直接點選配件；再次點選可移除。'),target,grid);
 function toggle(id){if(state.value.includes(id))state.value=state.value.filter(x=>x!==id);else if(state.value.length<q.requiredCount)state.value.push(id);else{say('已選滿三樣，請先移除一樣。');return}refresh()}
 function refresh(){const composite=el('div','hat-composite');const fallback=draw(q.target.placeholder,{variants:state.value.map(id=>q.items.find(x=>x.id===id).image.placeholder.variant)});composite.append(fallback);const paths=hatLayers(q.target,q.items,state.value);Promise.all(paths.map(path=>new Promise((resolve,reject)=>{if(!path){reject();return}const img=new Image();img.alt='';img.onload=()=>resolve(img);img.onerror=reject;img.src=path}))).then(layers=>composite.replaceChildren(...layers)).catch(()=>{});target.replaceChildren(composite,el('div','subtle',`已放入 ${state.value.length}/${q.requiredCount} 樣`));let chips=el('div','chip-line');for(let id of state.value){let item=q.items.find(x=>x.id===id);chips.append(b(item.label+' ×',()=>toggle(id),'chip secondary'))}target.append(chips);grid.replaceChildren();q.items.forEach(item=>{let btn=b('',()=>{if(!btn.dataset.suppress)toggle(item.id)},'choice');btn.append(visual(item.image),el('small','',item.label));btn.classList.toggle('selected',state.value.includes(item.id));btn.setAttribute('aria-pressed',String(state.value.includes(item.id)));dragGesture(btn,item.id,item.label,(id,t)=>{if(t?.closest('.hat-target')&&!state.value.includes(id))toggle(id)},item.image);grid.append(btn)})}refresh()}
function slots(q,area,say){const labels=getSlotLabels(q);let target=el('div','slot-target'+(labels?' has-labels':'')),grid=el('div','option-grid two');area.append(el('div','subtle','拖曳卡片到格子，或先點卡片，再點想放入的格子。'),target,grid);
 function place(id,i){if(!id)return;const before=state.value.indexOf(id);if(before>=0)state.value[before]=null;state.value[i]=id;state.selected=null;refresh()}
 function refresh(){target.replaceChildren();state.value.forEach((id,i)=>{let sl=b(id?cardBy(id).backText:'□',()=>{if(state.selected)place(state.selected,i);else if(state.value[i]){state.value[i]=null;refresh()}else say('請先選一張卡片。')},'slot'+(id?' filled':''));sl.dataset.slot=String(i);sl.setAttribute('aria-label',`左起第${i+1}格${labels?.[i]?'・'+labels[i]:''}${id?'：'+cardBy(id).backText:''}`);if(labels){const cell=el('div','slot-wrap');cell.dataset.slot=String(i);cell.append(sl);const caption=el('span','slot-caption',labels[i]);if(!labels[i])caption.setAttribute('aria-hidden','true');cell.append(caption);target.append(cell)}else target.append(sl)});target.append(el('b','',q.label.slice(-2)));grid.replaceChildren();for(let item of q.items){let card=cardBy(item.cardId);let used=state.value.includes(item.id);let btn=b('',()=>{if(btn.dataset.suppress)return;state.selected=state.selected===item.id?null:item.id;refresh()},'choice card-choice');btn.append(el('span','',card.backText),el('small','',card.title+(used?'（已放置）':'')));btn.classList.toggle('selected',state.selected===item.id);btn.setAttribute('aria-pressed',String(state.selected===item.id));dragGesture(btn,item.id,card.backText,(id,t)=>{let sl=t?.closest('[data-slot]');if(sl)place(id,Number(sl.dataset.slot))});grid.append(btn)}}refresh()}
function checklistKey(s){return 'winter-checklist:'+script.routeId+':'+script.variant+':'+(team||'preview')+':'+s.stepId}
function loadChecklist(s){if(!checklists[s.stepId]){let data;try{data=JSON.parse(localStorage.getItem(checklistKey(s)))}catch(_){}checklists[s.stepId]=data&&typeof data.values==='object'?data:{values:{},deadline:null,hints:0}}return checklists[s.stepId]}
function saveChecklist(s,data){try{localStorage.setItem(checklistKey(s),JSON.stringify(data))}catch(_){}}
function photoReminder(){return '拍好後打開 LINE 活動群組 →「相簿」→ 找「第 '+group+' 組｜'+team+'」那一本上傳。'}

function totalHints(){return hintOffset+Object.values(hintLog).reduce((sum,n)=>sum+(Number(n)||0),0)}
function reportEntry(){
 if(!chapters||!chapter())return;
 const c=chapter();
 if(c.kind==='prologue'||c.kind==='main'||c.kind==='normalEnding')reportEvent('enter');
 if(c.kind==='normalEnding'||c.kind==='bonus'){if(revealPoller)revealPoller.start();}
}
function reportEvent(event){
 if(runMode!=='captain'||!reporter)return;
 const c=chapter(), n=event==='perfect'?'彩蛋':chapterNumber(c,chapters);
 reporter.record({group,chapter:n,chapterTitle:c.title,hints:totalHints(),skips,perfect:event==='perfect',id:group+'-'+c.id+'-'+event});
}
function reportEnding(event){if(!reportedEnd.has(event)){reportedEnd.add(event);if(event==='perfect')reportEvent('perfect');else reportEvent('enter');saveCheckpoint()}}
async function copyText(value,status,{temporary=false}={}){
 try{await navigator.clipboard.writeText(value);status.textContent='已複製';return true}catch(_){
  const field=el('textarea');field.value=value;field.readOnly=true;if(temporary){field.style.position='fixed';field.style.left='-9999px'}
  (mc.querySelector('.resume-scroll')||mc).append(field);field.focus();field.select();
  try{const ok=document.execCommand('copy');status.textContent=ok?'已複製':temporary?'瀏覽器未允許複製，請再試一次。':'請長按欄位選取並複製';return !!ok}catch(_){status.textContent=temporary?'瀏覽器未允許複製，請再試一次。':'請長按欄位選取並複製';return false}finally{if(temporary)field.remove()}
 }
}
function getHelpLocation(){
 const unavailable='位置：未提供（請看「所在地標」）';
 return new Promise(resolve=>{
  let finished=false,timer;
  const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);resolve(value)};
  timer=setTimeout(()=>finish(unavailable),8000);
  try{
   if(!navigator.geolocation){finish(unavailable);return}
   navigator.geolocation.getCurrentPosition(pos=>{
    const {latitude,longitude,accuracy}=pos.coords;
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)){finish(unavailable);return}
    const precision=Number.isFinite(accuracy)?'（誤差約 '+Math.round(accuracy)+' 公尺）':'';
    finish('位置：https://maps.google.com/?q='+latitude.toFixed(6)+','+longitude.toFixed(6)+precision)
   },()=>finish(unavailable),{enableHighAccuracy:true,timeout:8000,maximumAge:0})
  }catch(_){finish(unavailable)}
 })
}
async function copyHelpInfo(text,status,openLine=false){
 mc.querySelector('.help-copy-retry')?.remove();status.textContent='正在取得位置（最多 8 秒）…';
 const value=getHelpLocation().then(location=>{const lines=text.split('\n');const where=lines.findIndex(x=>x.startsWith('目前章節：'));lines.splice(where<0?lines.length:where,0,location);return lines.join('\n')});
 let copied=false;
 // Initiate clipboard permission inside the original user gesture on browsers (including Safari)
 // supporting promised ClipboardItems. A temporary textarea fallback never persists coordinates.
 let early=null;
 try{if(navigator.clipboard?.write&&typeof ClipboardItem==='function')early=navigator.clipboard.write([new ClipboardItem({'text/plain':value.then(v=>new Blob([v],{type:'text/plain'}))})]).then(()=>true,()=>false)}catch(_){}
 const prepared=await value;
 if(early)copied=await Promise.race([early,new Promise(resolve=>setTimeout(()=>resolve(false),1500))]);
 if(!copied)copied=await copyText(prepared,status,{temporary:true});
 async function finishCopy(){status.textContent=openLine?'已複製，進群組後長按貼上':'已複製';if(openLine){saveCheckpoint();await new Promise(resolve=>setTimeout(resolve,150));window.location.assign('https://line.me/R/nv/chat')}}
 if(!copied){
  status.textContent='未能自動複製，請點「重試複製」（不會重新定位）。';
  const retry=b('重試複製',async()=>{retry.disabled=true;try{if(await copyText(prepared,status,{temporary:true})){retry.remove();await finishCopy()}}finally{retry.disabled=false}},'block secondary help-copy-retry');mc.append(retry);return false
 }
 await finishCopy();return true
}
function shortenHelp(value){const chars=Array.from(String(value||'').trim());return chars.length>20?chars.slice(0,20).join('')+'…':chars.join('')}
function firstSentence(value){const s=String(value||'').trim();return (s.match(/^[^。！？\n]+[。！？]?/)?.[0]||s).trim()}
function helpText(reason='',landmark=''){
 const c=chapters&&chapter(),s=c&&step();
 if(!c)return ['尚未載入有效組別｜請掃描任務袋裡的 QR 碼',reason&&'原因：'+reason,landmark.trim()&&'所在地標：'+landmark.trim()].filter(Boolean).join('\n');
 const nextChapter=s.type==='navigation'?chapters.slice(ci+1).find(x=>x.kind==='main'):null;
 const going=s.type==='navigation';
 const alternate=!going&&selection[c.id]==='alternate';
 const dest=going?(nextChapter?.location||'出發點'):(alternate?c.alternateFlow?.location||c.location:c.location);
 const mapNo=going?(nextChapter?.mapNo??chapters[0]?.mapNo):(alternate?c.alternateFlow?.mapNo:c.mapNo);
 const meetingNo=going?nextChapter?.mapMeetingNo:(alternate?c.alternateFlow?.mapMeetingNo:c.mapMeetingNo);
 const last=history.review().slice().reverse().find(x=>['system','hint','navigation','fieldAction'].includes(x.kind));
 const heading=s.type==='question'?(state.alternate?s.alternatePrompt?.text:s.promptLayout?.title||s.prompt):'';
 const at=s.type==='question'?shortenHelp(!state.alternate&&s.promptLayout?.title?heading:firstSentence(heading)):shortenHelp(last?.text||s.text||'');
 const meeting=meetingNo&&dest?.match(/^(.*?)（集合：(.+?)）$/);
 const placeLabel=meeting?meeting[1]+'（大地圖 '+mapNo+' 號；集合：'+meeting[2]+'，'+meetingNo+' 號）':dest+(mapNo?'（大地圖 '+mapNo+' 號）':'')+(meetingNo?'（集合 '+meetingNo+' 號）':'');
 const time=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 return ['第 '+group+' 組｜'+team,reason&&'原因：'+reason,landmark.trim()&&'所在地標：'+landmark.trim(),'目前章節：'+c.title,at&&'卡在：'+at,dest&&(going?'前往：':'目的地：')+placeLabel,'提示 '+totalHints()+' 段｜跳關 '+skips+' 次｜'+time].filter(Boolean).join('\n')
}
function showHelp(){
 secretDialog=false;
 mc.replaceChildren(el('h2','','複製求助資訊'),el('p','muted','迷路、手機有問題、道具不見，或卡關想要跳關碼，請到 LINE 活動大群提問，或私訊冬藏工作人員。'));
 const reason=el('select','help-select');reason.setAttribute('aria-label','求助原因');for(const value of ['','迷路','題目卡住','道具問題','其他']){const o=el('option','',value||'不選擇');o.value=value;reason.append(o)}
 const place=el('input');place.type='text';place.autocomplete='off';place.maxLength=100;place.placeholder='例如：路口、店家、附近地標';place.setAttribute('aria-label','我們現在在');
 const status=el('p','muted','');status.setAttribute('role','status');
 const reasonLabel=el('label','help-label','求助原因（選填）');reasonLabel.append(reason);const placeLabel=el('label','help-label','我們現在在：（選填）');placeLabel.append(place);
 const copy=b('複製求助資訊',()=>send(false),'block'),line=b('打開 LINE',()=>send(true),'block secondary');
 const map=b('🗺️ 打開電子地圖',()=>window.open('https://winter-walk-map.pumpkinmay-3833.chatgpt.site/','_blank','noopener,noreferrer'),'block secondary');
 let busy=false;
 async function send(open){if(busy)return;busy=true;copy.disabled=true;line.disabled=true;try{await copyHelpInfo(helpText(reason.value||'',place.value||''),status,open)}finally{busy=false;copy.disabled=false;line.disabled=false}}
 mc.append(reasonLabel,placeLabel,el('p','muted help-gps-note','兩欄均可留空。定位須經你同意，最多等待 8 秒；位置僅複製，不送出、不儲存。'),copy,line,map,status);
 if(!modal.open)modal.showModal();
}
$('helpButton').onclick=showHelp;
function showTruth(){
 secretDialog=false;clearTimeout(secretTimer);if(!truth)return;mc.replaceChildren(el('h2','',truth.title));if(typeof truth.image==='string'&&/^(https:\/\/|data:image\/(?:png|jpeg|webp);base64,)/i.test(truth.image)){const img=new Image();img.className='truth-image';img.alt=truth.title;img.referrerPolicy='no-referrer';img.src=truth.image;mc.append(img)}for(const para of truth.paragraphs)mc.append(el('p','truth-paragraph',para));if(!modal.open)modal.showModal();
}
function unlockTruth(data){truth=data;$('revealButton').hidden=false;$('secretButton').replaceChildren(el('span','secret-label-long','🔓 最後的密語'),el('span','secret-label-short','🔓 密語'));$('secretButton').setAttribute('aria-label','最後的密語（已開放）');if(secretDialog&&modal.open){secretDialog=false;clearTimeout(secretTimer);showTruth()}}
$('revealButton').onclick=showTruth;
function showSecret(){
 secretDialog=true;clearTimeout(secretTimer);
 if(truth){secretDialog=false;showTruth();return}
 const locked=secretLocked();
 if(locked){mc.replaceChildren(el('h2','','最後的密語'),el('p','','回到出發點，大家一起解開之後再輸入。'),el('p','secret-lock-notice','🔒 14:00 開放'));if(!modal.open)modal.showModal();secretTimer=setTimeout(()=>{if(secretDialog&&modal.open)showSecret()},Math.max(1,Date.parse('2026-12-26T14:00:00+08:00')-Date.now()+100));void revealPoller?.refresh();return}
 void revealPoller?.refresh();
 mc.replaceChildren(el('h2','','最後的密語'),el('p','','回到出發點，大家一起解開之後再輸入。'));const inp=el('input');inp.type='text';inp.autocomplete='off';inp.setAttribute('aria-label','最後的密語');inp.placeholder='輸入密語';const message=el('p','feedback');const go=b('確認密語',async()=>{if(secretLocked()&&!truth){showSecret();return}const code=inp.value.trim();if(!code){message.textContent='請先輸入密語。';return}go.disabled=true;try{const url=new URL(String(window.WINTER_PROGRESS_ENDPOINT||''));url.searchParams.set('action','reveal');url.searchParams.set('code',code);const r=await fetch(url.toString(),{cache:'no-store',referrerPolicy:'no-referrer'});const d=await r.json();if(r.ok&&d.ok===true&&d.codeAccepted===true&&d.reveal===true&&typeof d.title==='string'&&Array.isArray(d.paragraphs)){unlockTruth(d);showTruth()}else if(d.codeAccepted===false){message.textContent='還不對喔，再和大家討論看看。'}else{message.textContent='密語服務尚未開放，請稍後再試。'}}catch(_){message.textContent='目前無法連線，請稍後再試。'}finally{go.disabled=false}},'block');mc.append(inp,go,message);if(!modal.open)modal.showModal()
}
$('secretButton').onclick=showSecret;
function currentResume(){return encodeResume({group,ci,si,hints:totalHints(),skips,revealed:state.revealed||checklists[step()?.stepId]?.hints||0,alternate:selection[chapter().id]==='alternate'},captainKey)}
function resumeFrom(d){
 if(!d||!chapters[d.ci]?.steps[d.si])return false;
 // Reconstruct the cursor and prior earned cards/questions from the unchanged script; private free-text never leaves the phone.
 clearTyping();history.reset();tapGuard.reset();ci=d.ci;si=d.si;items=new Set();correct=new Set();responses={};selection={};checklists={};hintLog={};skips=d.skips;hintOffset=d.hints;state={};reportedEnd=new Set();completedAt=null;lastPose='中';
 for(let i=0;i<=ci;i++){const c=chapters[i];if(i<ci)for(const id of c.cardsOnComplete||[])items.add(id);for(const s of c.steps.slice(0,i<ci?c.steps.length:si)){if(s.type==='awardCard')items.add(s.cardId);if(s.type==='question')correct.add(s.questionId)}}
 if(d.alternate)selection[chapter().id]='alternate';
 const q=step();if(q.type==='question'&&d.revealed){state.revealed=Math.min(q.hints.length,d.revealed);hintLog[q.questionId]=state.revealed;hintOffset=Math.max(0,hintOffset-state.revealed);for(const [i,h] of q.hints.slice(0,state.revealed).entries())history.record({id:q.questionId+':hint:'+(i+1),stepId:q.stepId,kind:'hint',label:h.speaker+'・提示 '+(i+1),text:h.text})}
 if(q.type==='timedChecklist'&&d.revealed){const n=Math.min(q.hints.length,d.revealed);checklists[q.stepId]={values:{},deadline:null,hints:n};hintLog[q.stepId]=n;hintOffset=Math.max(0,hintOffset-n)}
 if(chapter().kind==='bonus')reportedEnd.add('normal');
 if(chapter().kind==='bonus'&&chapter().steps.filter(x=>x.type==='question').every(x=>correct.has(x.questionId))){reportedEnd.add('perfect');completedAt=new Date();reportEvent('perfect')}
 modal.close();render();return true;
}
function stepLabel(c,s,i){
 if(i===0)return '第一句';
 if(s.stepId==='zhen-00-s07')return '拿到訂製單';
 if(s.type==='awardCard')return '拿到'+(cardBy(s.cardId)?.title||'道具');
 if(s.type==='question')return firstSentence(s.prompt).slice(0,24);
 if(s.type==='navigation')return '前往下一站';
 return Array.from(s.text||s.title||({system:'任務提示',photoTask:'拍照任務',ending:'過關',dialogue:'對話'}[s.type]||'步驟 '+(i+1))).slice(0,24).join('')
}
function cursorLabel(cIndex,sIndex){const c=chapters[cIndex],s=c.steps[sIndex];return c.title+(sIndex===0&&c.kind==='prologue'?'｜第一句':'（'+stepLabel(c,s,sIndex)+'）')}
function compareResume(d){
 if(d.ci!==ci)return d.ci-ci;if(d.si!==si)return d.si-si;
 const here=[totalHints(),skips,state.revealed||checklists[step()?.stepId]?.hints||0],there=[d.hints,d.skips,d.revealed];
 // Same cursor: additional hints can be carried over, but any loss of counts must be confirmed.
 if(there.some((n,i)=>n<here[i])||d.alternate!==(selection[chapter().id]==='alternate'))return -1;
 return there.some((n,i)=>n>here[i])?1:0
}
function confirmRollback(d){
 mc.replaceChildren(el('h2','','要回到較舊的進度嗎？'),el('p','muted','這組進度碼比你們目前的位置更早。取消可保留目前所有進度。'));
 const details=el('div','progress-comparison');details.append(el('p','progress-current','目前：'+cursorLabel(ci,si)),el('p','progress-old','這組碼：'+cursorLabel(d.ci,d.si)));if(d.ci===ci&&d.si===si)details.append(el('p','muted','目前提示 '+totalHints()+' 段／跳關 '+skips+' 次；這組碼提示 '+d.hints+' 段／跳關 '+d.skips+' 次。'));mc.append(details);
 const row=el('div','resume-actions confirm-actions');const cancel=b('取消（建議）',()=>modal.close(),'block');cancel.autofocus=true;
 row.append(cancel,b('確定回去',()=>{saveUndo();resumeFrom(d)},'block secondary'));const scroll=el('div','resume-scroll');scroll.append(...Array.from(mc.children));mc.replaceChildren(scroll,row);cancel.focus?.();syncResumeViewport()
}
function showResume(){
 if(!chapters)return;secretDialog=false;modal.classList.add('resume-modal');
 const code=currentResume(),status=el('p','muted','');status.setAttribute('role','status');
 mc.replaceChildren(el('h2','','六碼進度碼'),el('p','','換手機時，掃描原本的 QR 碼，再輸入此碼接續到目前步驟。'),el('p','resume-code',code),b('複製進度碼',()=>copyText(code,status),'block secondary'));
 const input=el('input');input.type='text';input.maxLength=6;input.autocomplete='off';input.autocapitalize='characters';input.spellcheck=false;input.setAttribute('aria-label','輸入六碼進度碼');input.placeholder='輸入舊手機進度碼';
 const submit=b('接續遊戲',()=>{const d=decodeResume(input.value,group,captainKey);if(!d||!chapters[d.ci]?.steps[d.si]){status.textContent='進度碼不正確或不屬於此組。';return}const order=compareResume(d);if(order===0){status.textContent='你們已經在這裡了';return}if(order<0){confirmRollback(d);return}resumeFrom(d)},'block');
 const content=el('div','resume-scroll');content.append(...Array.from(mc.children),input,status,el('p','muted','換機會保留步驟、提示及跳關次數、已取得的道具；未完成的輸入和回憶卡填寫需重新填寫。'));
 const actions=el('div','resume-actions');actions.append(submit);mc.replaceChildren(content,actions);
 input.addEventListener('focus',()=>setTimeout(syncResumeViewport,120));input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit.click()}});
 if(!modal.open)modal.showModal();syncResumeViewport();
}
$('resumeButton').onclick=showResume; if($('undoResume'))$('undoResume').onclick=restoreUndo;
(async()=>{try{
 const params=new URLSearchParams(location.search),g=params.get('g');
 config={endpoint:String(window.WINTER_PROGRESS_ENDPOINT||'').trim()};revealPoller=createRevealPoller({endpoint:config.endpoint,onReveal:unlockTruth});revealPoller.start();
 if(!/^[1-7]$/.test(g||'')||params.getAll('g').length!==1||params.getAll('k').length>1||(params.has('k')&&!params.get('k'))){main.replaceChildren(el('p','loading','請掃描任務袋裡的 QR 碼'));return}
 group=Number(g);captainKey=params.get('k')||'';runMode=captainKey?'captain':'member';
 const groups=await fetch('groups.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('groups');return r.json()});
 const entry=groups[g];if(!entry||!/^(zhen|qin|shun|long|cheng)-[AB]$/.test(entry.script))throw Error('group');
 team=entry.name;
 const r=await fetch(entry.script+'.json',{cache:'no-store'});if(!r.ok)throw Error('load');script=await r.json();
 if(script.routeId+'-'+script.variant!==entry.script)throw Error('group script mismatch');
 config={endpoint:String(window.WINTER_PROGRESS_ENDPOINT||'').trim()};
 checkpointKey='winter-checkpoint:v3-1222:'+group+':'+runMode+':'+script.contentVersion;
 if(runMode==='captain'){reporter=window.createWinterProgress({endpoint:config.endpoint,group,key:captainKey,onStatus:syncStatus});$('syncStatus').hidden=false;$('syncStatus').onclick=()=>reporter.flush();}
 $('groupTitle').textContent='第 '+group+' 組｜'+team;$('roleTitle').textContent=captainKey?'隊長機':'夥伴機';$('roleTitle').hidden=false;$('gameTools').hidden=false;$('progressPanel').hidden=false;$('bagButton').hidden=!script.cards?.length;document.title='冬藏｜'+team;
 for(const [key,path] of Object.entries(script.assets?.ui||{})){const variable='--art-'+key.replace(/[A-Z]/g,x=>'-'+x.toLowerCase());document.documentElement.style.setProperty(variable,'url("'+path+'")');}
 chapters=buildChapters(script);if(!chapters.length)throw Error('no chapters');
 
 restoreCheckpoint();loadUndo();render();
 window.addEventListener('pagehide',saveCheckpoint);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)saveCheckpoint();else{reporter?.flush();revealPoller?.refresh()}});
 document.addEventListener('click',()=>queueMicrotask(saveCheckpoint));document.addEventListener('input',()=>queueMicrotask(saveCheckpoint));
 }catch(e){main.replaceChildren(el('p','loading','劇本載入失敗，請重新整理或使用活動協助。'));console.error(e)}})();
