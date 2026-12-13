const prefix='shake-moments-assets-', version=prefix+'4';
const files=['./','./index.html','./style.css?v=20261213d','./app.js?v=20261213d','./shake.svg','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'].map(file=>new URL(file,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(u.pathname.endsWith('/app.js')||u.pathname.endsWith('/style.css'))u.search='?v=20261213d';else u.search='';
 if(e.request.method!=='GET'||!files.includes(u.href))return;
 e.respondWith(caches.open(version).then(async c=>(await c.match(u.href))||fetch(e.request)));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const scope=self.registration.scope;
  const tabs=await self.clients.matchAll({type:'window'});
  const tab=tabs.find(t=>t.frameType==='top-level'&&t.url.startsWith(scope));
  if(tab)return tab.focus();
  return self.clients.openWindow(scope);
 })());
});
