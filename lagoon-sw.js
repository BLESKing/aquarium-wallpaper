const cacheName='aquarium-2.3-v1';
const urls=['iphone.html','iphone.html?v=23','lagoon.js?v=23','reef23.js','builder23.js','sand.png','ornaments.png','reefdecor.png','veil.webp','moon.webp','reef21.bin','light.png','garden.png','swimmers.png','lagoon.webmanifest'].map(p=>new URL(p,self.location).href);
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
self.onfetch=e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)));
};
self.onactivate=e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(names=>Promise.all(names.filter(k=>/^aquarium-\d/.test(k)&&k!==cacheName).map(k=>caches.delete(k))))]));
