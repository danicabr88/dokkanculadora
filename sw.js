const cacheName='dokal-local-d061e381a724cfa6'
const files=['./index.html','./planner.css','./planner.js','./offense.js','./languages.js','./damage.js','./dokkan.js','./events.js','./datos/combates.js','./datos/personajes.js','./icon.svg','./manifest.webmanifest']
files.push('./icon192.png','./icon512.png','./team.js','./simulation.js')
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('dokal-local-') && name!==cacheName) await caches.delete(name)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin) return
  const path=url.pathname===new URL('./',location.href).pathname?'./index.html':files.find(file=>new URL(file,location.href).pathname===url.pathname)
  if(!path){
    if(url.href.startsWith(new URL('./imagenes/',location.href).href)){
      e.respondWith(caches.open(cacheName).then(async cache=>{
        const cached=await cache.match(e.request)
        if(cached) return cached
        const response=await fetch(e.request)
        if(response.ok) await cache.put(e.request,response.clone()).catch(()=>{})
        return response
      }))
    }
    return
  }
  e.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path))||fetch(e.request)))
})
