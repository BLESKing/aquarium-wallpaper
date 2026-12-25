const cacheName='aquarium-2.2-v1';
const urls=['iphone.html','iphone.html?v=22','lagoon.js?v=22','reef22.js','builder22.js','laguna.png','ornaments.png','reef21.bin','light.png','garden.png','swimmers.png','lagoon.webmanifest'].map(p=>new URL(p,self.location).href);
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
self.onfetch=e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)));
};
self.onactivate=e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(names=>Promise.all(names.filter(k=>/^aquarium-\d/.test(k)&&k!==cacheName).map(k=>caches.delete(k))))]));
