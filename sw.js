const V='limdu-v1',SHELL=['./','manifest.webmanifest','icon-192.png','rubik-400.woff2','rubik-500.woff2','rubik-700.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('limdu-v')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const home=q=>new URL('./'+q,self.registration.scope).href;
async function share(req){
  try{
    const d=await req.formData(),c=await caches.open('limdu-inbox');
    for(const k of await c.keys())await c.delete(k);
    let n=0;
    for(const f of d.getAll('files'))if(f&&f.size&&n<5)await c.put(home('inbox-'+n++),new Response(f,{headers:{'content-type':f.type||'image/jpeg'}}));
    const t=['title','text','url'].map(k=>d.get(k)).filter(x=>typeof x==='string'&&x.trim()).join('\n');
    if(t)await c.put(home('inbox-text'),new Response(t));
  }catch(_){}
  return Response.redirect(home('?shared=1'),303);
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method==='POST'&&u.pathname.endsWith('/share')){e.respondWith(share(e.request));return}
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  // fresh when online, saved copy when not
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(V).then(c=>c.put(e.request.mode==='navigate'?home(''):e.request,k))}return r})
    .catch(()=>caches.match(e.request.mode==='navigate'?home(''):e.request).then(r=>r||Response.error())));
});
// a push carries nothing: the notification is built here, from what the app saved on this phone
const data=async k=>{const r=await(await caches.open('limdu-data')).match(home(k));return r?r.json():null};
const keepData=async(k,v)=>(await caches.open('limdu-data')).put(home(k),new Response(JSON.stringify(v)));
const days=d=>{const[y,m,n]=d.split('-').map(Number),t=new Date();return Math.round((new Date(y,m-1,n)-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5)};
const when=d=>{const n=days(d);return n===0?'היום':n===1?'מחר':n===2?'מחרתיים':n===7?'בעוד שבוע':`בעוד ${n} ימים`};
// paired with a computer: the newest list is in the locked box, and only this phone has the key
const API='https://limdu.pages.dev',sha=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
async function box(k){
  const id=[...(await sha('id'+k)).slice(0,16)].map(x=>x.toString(16).padStart(2,'0')).join('');
  const r=await(await fetch(API+'/sync',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'get',id}),signal:AbortSignal.timeout(15000)})).json();
  if(!r.blob)return null;
  const a=Uint8Array.from(atob(r.blob),c=>c.charCodeAt(0)),key=await crypto.subtle.importKey('raw',await sha('enc'+k),'AES-GCM',false,['decrypt']);
  const o=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},key,a.slice(12))));
  return o.move?box(o.move):o;
}
async function plan(){
  const L=await data('plan')||[],k=await data('group');if(!k)return L;
  try{const o=await box(k);if(!o)return L;const r=[...o.plan,...L.filter(p=>!o.plan.some(q=>q.k===p.k))];return r.filter(p=>o.X.some(x=>x.id===p.id&&x.d===p.d&&!x.done))}catch(_){return L}
}
async function remind(){
  const now=Date.now(),R=await plan(),S=await data('shown')||[];
  const due=R.filter(r=>r.at<=now+6e4&&r.at>now-2592e5&&!S.includes(r.k)&&days(r.d)>=0),one=due.filter((r,i)=>due.findIndex(q=>q.id===r.id)===i);
  const base={icon:'icon-192.png',dir:'rtl',lang:'he'},show=(t,b,tag)=>self.registration.showNotification(t,{...base,body:b,tag,renotify:true});
  if(one.length){
    await keepData('shown',[...S,...due.map(r=>r.k)].slice(-300));
    if(one.length===1){const r=one[0],[,m,n]=r.d.split('-').map(Number);return show(`${when(r.d)}: ${r.t}`,`${r.c}, ${n}/${m}${r.h?' בשעה '+r.h:''}`,'limdu-'+r.k)}
    return show(`${one.length} מועדים מתקרבים`,one.sort((a,b)=>a.d<b.d?-1:1).map(r=>`${when(r.d)}: ${r.t}, ${r.c}`).join('\n'),'limdu-many-'+now);
  }
  if(await data('hello')){await keepData('hello',false);return show('התזכורות פועלות','כאן תופיע תזכורת לפני כל מועד','limdu-hello')}
  return show('LIMDU','כדאי להציץ במועדים הקרובים','limdu-look');
}
self.addEventListener('push',e=>e.waitUntil(remind()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(c=>c.url.startsWith(home('')));return c?c.focus():clients.openWindow(home(''))}))});
