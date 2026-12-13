const prefix='shake-moments-assets-', version=prefix+'5';
const files=['./','./index.html','./style.css?v=20261213e','./app.js?v=20261213e','./push.js?v=20261213e','./shake.svg','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'].map(file=>new URL(file,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(u.pathname.endsWith('/push.js')||u.pathname.endsWith('/app.js')||u.pathname.endsWith('/style.css'))u.search='?v=20261213e';else u.search='';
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
self.addEventListener('push',event=>{
 let msg={};
 try{msg=event.data.json()}catch{}
 const test=msg?.test===true;
 event.waitUntil(self.registration.showNotification('奶昔时光',{
  body:test?'锁屏测试成功，之后会按打卡时间提醒。':'下一杯奶昔时间到了，点这里打卡。',
  tag:test?'shake-test':'shake-next',icon:new URL('./icon-192.png',self.registration.scope).href
 }));
});
