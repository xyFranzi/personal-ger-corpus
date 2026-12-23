const version='local'
const prefix='wortheft:'+self.registration.scope+':'
const cacheName=prefix+version
const assets=['./','index.html','app.js','style.css','icons.js','archive.js','berlin.svg','manifest.webmanifest','icon-192.png','icon-180.png','icon-512.png']
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(url=>new Request(new URL(url,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 if(e.request.method==='GET')e.respondWith(caches.open(cacheName).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))
}
