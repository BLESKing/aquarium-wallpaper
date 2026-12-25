const cacheName='aquarium-2.1-v1';
const urls=['iphone.html','iphone.html?v=21','lagoon.js?v=21','reef21.js','reef21.bin','light.png','garden.png','swimmers.png','lagoon.webmanifest'].map(p=>new URL(p,self.location).href);
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
self.onfetch=e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)));
};
self.onactivate=e=>e.waitUntil(self.clients.claim());
