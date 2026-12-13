'use strict';
const pushController=(()=>{
 const api='https://shake-moments-push.shake-push.workers.dev/v1';
 const vapid='BK6Y7T_-2tEHJ7-xQUtHNPOj4mQi4jNd6Xe_bNZAbDOjZg0XEfPHIDb_5n9NtMrMukivdAD3iuLgOkgaDEix_S8';
 const storageKey='shakeMoments.push.v1';
 let cfg={},subscription,working=false,problem='',trialMessage='',nextRetry=0,inflight=0;
 const active=()=>!!cfg.on;
 const standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches;
 const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const available=()=>self===top&&(!ios()||standalone())&&canNotify()&&'PushManager' in window;
 const read=()=>{try{cfg=JSON.parse(localStorage.getItem(storageKey))||{}}catch{cfg={}}};
 function persist(change){
  const next={...cfg,...change};
  localStorage.setItem(storageKey,JSON.stringify(next));
  cfg=next;
 }
 function describe(cup){
  if(!cfg.on&&!cfg.pending)return '';
  if(problem)return problem;
  if(cfg.on&&self===top&&'Notification' in window&&Notification.permission!=='granted')return '请在系统设置中允许奶昔时光发送通知。';
  if(cfg.pending)return cfg.on?'锁屏提醒同步中…':'正在取消锁屏提醒…';
  if(!cup)return '今日已完成，锁屏提醒已停止。';
  if(!cup.at)return '下一杯已跨天，今天不再提醒。';
  if(+cup.at<=Date.now())return '已到时间，打卡后安排下一杯。';
  return '已安排 '+cup.time+' 的锁屏提醒';
 }
 function draw(cup){
  const stateText=describe(cup);
  const line=$('#pushState');
  if(line){
   line.hidden=!stateText;
   line.classList.toggle('warn',!!problem);
   if(line.textContent!==stateText)line.textContent=stateText;
  }
  if(cfg.on&&$('#alertButton')){
   $('#alertButton').classList.add('on');
   $('#alertButton span').textContent='锁屏';
   $('#alertButton').setAttribute('aria-label','设置锁屏提醒');
  }
  if(!alerts.open)return;
  const switcher=$('#cloudSwitch'),trial=$('#trial'),msg=$('#cloudMessage');
  const blocked=!available()||Notification.permission==='denied';
  let tip='允许通知后，每次打卡都会自动安排下一杯。';
  if(self!==top)tip='请从主屏幕单独打开「奶昔时光」，在里面开启提醒并打卡。';
  else if(ios()&&!standalone())tip='请用 Safari 分享到主屏幕，再从桌面打开奶昔时光。';
  else if(!available())tip='此处不支持推送。iPhone 请使用 iOS 16.4 或更高版本。';
  else if(blocked)tip='请在系统设置中允许奶昔时光发送通知。';
  msg.classList.toggle('warn',!!problem);
  const text=trialMessage||problem||(blocked?tip:stateText||tip);
  if(msg.textContent!==text)msg.textContent=text;
  switcher.hidden=!cfg.on&&blocked;
  switcher.disabled=working;
  switcher.classList.toggle('secondary',!!cfg.on);
  switcher.textContent=working?'请稍候…':cfg.on?'关闭锁屏提醒':'开启锁屏提醒';
  trial.hidden=!cfg.on||blocked;
  trial.disabled=working||!!cfg.pending||!!trialMessage;
  $('#retryPush').hidden=!cfg.pending||!problem;
 }
 async function getSub(join=false){
  if(subscription&&!join)return subscription;
  const reg=await navigator.serviceWorker.getRegistration(new URL('./',location.href))||
   await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(resolve,5000))]);
  if(!reg?.active||!reg.pushManager)throw Error('worker');
  const existing=await reg.pushManager.getSubscription();
  if(existing)subscription=existing;
  else if(join){
   const bytes=Uint8Array.from(atob(vapid.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
   subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  }else throw Error('expired');
  return subscription;
 }
 const revision=()=>Math.max(Date.now(),(cfg.rev||0)+1);
 async function post(job,sub){
  const payload={key:cfg.key,rev:job.rev,at:job.at,test:!!job.test,sub:sub?.toJSON()};
  const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
   mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
   keepalive:true,signal:AbortSignal.timeout(12000),body:JSON.stringify(payload)});
  if(!res.ok||!(await res.json()).ok)throw Error(String(res.status));
 }
 async function dispatch(job){
  if(inflight===job.rev)return;
  inflight=job.rev;
  try{
   const sub=cfg.on&&job.at?await getSub():null;
   if(cfg.pending?.rev!==job.rev)return;
   await post(job,sub);
   if(cfg.pending?.rev!==job.rev)return;
   persist({pending:null});
   problem='';nextRetry=0;
  }catch(e){
   if(cfg.pending?.rev!==job.rev)return;
   problem=e.message==='expired'?'通知订阅已失效，请关闭后重新开启。':
    '提醒未同步，旧提醒可能仍会响。联网后自动重试。';
   nextRetry=Date.now()+30000;
  }finally{
   if(inflight===job.rev)inflight=0;
   draw(nextCup());
  }
 }
 function update(cup){
  const target=cfg.on?(cup?.id||date+'-done'):'off';
  try{
   const stale=cfg.pending&&((cfg.pending.at&&cfg.pending.at<=Date.now())||cfg.pending.rev<=Date.now()-86400000);
   if(cfg.key&&(cfg.target!==target||stale)){
    const at=cfg.on&&cup?.at&&+cup.at>Date.now()?+cup.at:null;
    const rev=revision();
    persist({rev,target,pending:{at,rev}});
    problem='';nextRetry=0;
   }
   if(cfg.pending&&Date.now()>=nextRetry)dispatch(cfg.pending);
  }catch{problem='设备存储不可用，提醒未更新。'}
  draw(cup);
 }
 async function toggle(){
  working=true;problem='';trialMessage='';
  draw(nextCup());
  try{
   if(cfg.on){
    persist({on:false});
    syncAlerts();
    try{const old=await getSub();await old.unsubscribe()}catch{}
    subscription=null;
   }else{
    if(Notification.permission!=='granted'&&(await Notification.requestPermission())!=='granted'){
     throw Error('denied');
    }
    await getSub(true);
    const key=cfg.key||Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    persist({key,on:true,target:null});
    saveAlerts({enabled:true,system:false});
    refresh();
   }
  }catch(e){
   problem=e.message==='denied'?'请先在系统设置中允许通知。':'开启失败，请检查网络和通知权限，重新打开后重试。';
  }finally{working=false;draw(nextCup())}
 }
 async function test(){
  working=true;
  draw(nextCup());
  try{
   const sub=await getSub();
   const rev=revision();
   persist({rev});
   await post({rev,at:null,test:true},sub);
   trialMessage='现在可以锁屏，约 15 秒后会收到测试通知。';
  }catch{trialMessage='测试未安排，请检查网络，30 秒后重试。'}
  finally{
   working=false;draw(nextCup());
   setTimeout(()=>{trialMessage='';draw(nextCup())},30000);
  }
 }
 function init(){
  read();
  $('#cloudSwitch').onclick=toggle;
  $('#trial').onclick=test;
  $('#retryPush').onclick=()=>{problem='';nextRetry=0;refresh()};
  window.addEventListener('online',()=>{nextRetry=0;refresh()});
  window.addEventListener('storage',e=>{if(e.key===storageKey){read();problem='';draw(nextCup())}});
 }
 return {init,available,active,update};
})();
