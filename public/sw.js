const cacheName='floe-shell-1'
const shell=['./','./index.html','./style.css','./icon.svg','./192.png','./512.png','./app.webmanifest','./app.js','./art.js','./store.js','./icons.js','./lib/notes.js']
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(shell))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('floe-shell-')&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method==='GET'&&url.origin===location.origin&&shell.includes('.'+url.pathname))
    event.respondWith(caches.match(event.request,{ignoreSearch:true}).then(r=>r||fetch(event.request)))
})
