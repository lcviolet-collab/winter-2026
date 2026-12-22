// 6-character offline cursor. Includes group, chapter/step, cumulative counts, current hints and alternate flow.
const RADICES=[7,9,64,32,16,4,2];
function check(s,key){let h=2166136261;for(const x of s+'|'+key){h=Math.imul(h^x.charCodeAt(0),16777619)}return (h>>>0)%36;}
export function encodeResume(d,key=''){const vals=[d.group-1,d.ci,d.si,d.hints,d.skips,d.revealed,d.alternate?1:0];let n=0;for(let i=0;i<RADICES.length;i++){if(!Number.isInteger(vals[i])||vals[i]<0||vals[i]>=RADICES[i])throw Error('進度碼範圍錯誤');n=n*RADICES[i]+vals[i]}const payload=n.toString(36).toUpperCase().padStart(5,'0');return payload+check(payload,key).toString(36).toUpperCase()}
export function decodeResume(code,group,key=''){const s=String(code).trim().toUpperCase();if(!/^[0-9A-Z]{6}$/.test(s)||parseInt(s[5],36)!==check(s.slice(0,5),key))return null;let n=parseInt(s.slice(0,5),36),v=[];for(let i=RADICES.length-1;i>=0;i--){v[i]=n%RADICES[i];n=Math.floor(n/RADICES[i])}if(n||v[0]+1!==group)return null;return {group,ci:v[1],si:v[2],hints:v[3],skips:v[4],revealed:v[5],alternate:!!v[6]}}
export function chapterNumber(c,chapters){if(c.kind==='prologue')return 0;if(c.kind==='normalEnding')return '結局';if(c.kind==='bonus')return '彩蛋';return chapters.filter(x=>x.kind==='main').findIndex(x=>x.id===c.id)+1}
export function skipEligible(c,q,revealed){return c.kind==='main'&&c.skip?.enabled&&q.validation?.method==='sha256'&&q.hints?.length>=3&&revealed>=3}
export function secretLocked(now=Date.now()){return now>=Date.parse('2026-12-26T00:00:00+08:00')&&now<Date.parse('2026-12-26T14:00:00+08:00')}
export function createRevealPoller({endpoint,onReveal,storage=localStorage,fetchFn=fetch,setTimer=setInterval}){
 let active=false,pending=false,done=false;
 const cache=Date.now()>=Date.parse('2026-12-26T00:00:00+08:00')&&Date.now()<Date.parse('2026-12-27T00:00:00+08:00')?'winter-truth-v3-event':'winter-truth-v3';
 const valid=d=>d?.ok===true&&d.reveal===true&&typeof d.title==='string'&&Array.isArray(d.paragraphs)&&d.paragraphs.every(p=>typeof p==='string');
 function show(d){if(!valid(d))return false;done=true;onReveal(d);try{storage.setItem(cache,JSON.stringify(d))}catch(_){}return true}
 async function refresh(){if(!active||done||pending||!endpoint)return;pending=true;try{const u=new URL(endpoint);u.searchParams.set('action','reveal');const r=await fetchFn(u.toString(),{cache:'no-store'});if(r.ok)show(await r.json())}catch(_){}finally{pending=false}}
 return {start(){if(active)return;active=true;try{if(show(JSON.parse(storage.getItem(cache))))return}catch(_){}void refresh();setTimer(refresh,30000)},refresh};
}
