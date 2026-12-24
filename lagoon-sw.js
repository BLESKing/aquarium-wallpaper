const cacheName='aquarium-1.8-v1';
const urls=['iphone.html','lagoon.js','garden.png','swimmers.png','lagoon.webmanifest'].map(p=>new URL(p,self.location).href);
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(urls)));
self.onfetch=e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request))||fetch(e.request)));
};