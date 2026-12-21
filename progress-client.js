/* Only the captain QR supplies the key. Local queue retains events, never the key. */
(function(global){
 global.createWinterProgress=function({endpoint='',group,key,onStatus=()=>{}}){
  const enabled=Number.isInteger(group)&&group>=1&&group<=7&&typeof key==='string'&&key.length>0;
  const prefix='winter-event-v3:'+group+':', queue=new Map(), sent=new Set();let busy=false,confirmed=null;
  try{const old=JSON.parse(localStorage.getItem(prefix+'queue')||'[]');for(const e of old)queue.set(e.id,e);for(const id of JSON.parse(localStorage.getItem(prefix+'sent')||'[]'))sent.add(id)}catch(_){}
  function persist(){try{localStorage.setItem(prefix+'queue',JSON.stringify([...queue.values()]));localStorage.setItem(prefix+'sent',JSON.stringify([...sent]))}catch(_){}}
  function notify(){try{onStatus({pending:queue.size,online:navigator.onLine!==false,confirmed})}catch(_){}}
  function record(e){if(!enabled||e.group!==group||!e.id||sent.has(e.id)||queue.has(e.id))return;queue.set(e.id,{...e});persist();notify();void flush()}
  async function flush(){notify();if(!enabled||!endpoint||busy||navigator.onLine===false)return;busy=true;
   try{for(const e of [...queue.values()]){
    if(navigator.onLine===false)break;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
    try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...e,key}),signal:controller.signal});if(!r.ok)continue;const data=await r.json();if(data.ok!==true&&data.received!==true)continue;queue.delete(e.id);sent.add(e.id);confirmed=new Date().toISOString();persist();notify()}catch(_){}finally{clearTimeout(timeout)}
   }}finally{busy=false;notify()}
  }
  if(enabled){global.addEventListener('online',flush);global.addEventListener('offline',notify);setInterval(flush,30000);void flush()}
  return {enabled,record,flush};
 };
})(window);
