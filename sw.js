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
