const V='pliage-90',F=['./','index.html','manifest.json','icon.png','scan.js','dxf.js','photo.js','dessin.js','proj.js','three3d.js','pdf.min.mjs','pdf.worker.min.mjs','lang.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pliage-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(q=>q.put('index.html',c))}return r}).catch(()=>caches.match('index.html')));
 else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
