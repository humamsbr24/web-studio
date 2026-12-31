const V='web-studio-v12',A=['/web-studio/','/web-studio/index.html','/web-studio/style.css','/web-studio/app.js','/web-studio/studio.js','/web-studio/markdown.js','/web-studio/manifest.json','/web-studio/icons/icon-192.png','/web-studio/icons/icon-512.png','/web-studio/icons/apple-touch-icon.png','/web-studio/icons/logo.png','/web-studio/icons/mark.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>{
    const net=fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>hit||caches.match('/web-studio/index.html'));
    return hit||net;
  }));
});
