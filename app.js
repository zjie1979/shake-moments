'use strict';
const $=q=>document.querySelector(q), app=$('#app');
const pad=n=>String(n).padStart(2,'0');
function key(d=new Date()){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function clock(n){return pad(Math.floor(n/60))+':'+pad(n%60)}
function title(d){return (d.getMonth()+1)+'月'+d.getDate()+'日'}
function icon(id){return '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'}
const baseline={ml:125,count:4,start:480,gap:60,kcal:0};
const dbKey='shakeMoments.v1';
let state={plan:baseline,days:{}}, active='today', date=key(), selected=date, toastId;
function load(){
 try{const saved=JSON.parse(localStorage.getItem(dbKey));if(saved?.plan&&saved.days)state=saved}
 catch{notify('无法读取记录，请检查浏览器存储设置',true)}
}
function save(next){
 try{localStorage.setItem(dbKey,JSON.stringify(next));state=next;return true}
 catch{notify('未能保存，请检查设备存储空间',true);return false}
}
function notify(msg,sticky=false){
 const t=$('#toast');clearTimeout(toastId);t.textContent=msg;t.hidden=false;
 if(!sticky)toastId=setTimeout(()=>t.hidden=true,1800);
}
const getDay=(day=date)=>state.days[day]||{plan:state.plan,checks:{}};
const timeNow=d=>clock(d.getHours()*60+d.getMinutes());
function editButton(i,done){
 const label=done?'改时间':'补打卡';
 return `<button class="editTime" aria-label="第 ${i+1} 杯${label}" data-edit="${i}">${label}</button>`;
}
const number=r=>Object.keys(r.checks).length;
const energy=(p,n)=>p.kcal?' · '+Math.round(p.kcal*n/p.count)+' 千卡':'';
// Today and history share HH:mm strings. Cup numbers need not match tap order.
function schedule(plan,checks){
 const times=Object.values(checks).map(time=>{
  const [h,m]=time.split(':').map(Number);
  return h*60+m;
 });
 let cursor=times.length?Math.max(...times)+plan.gap:plan.start;
 return Array.from({length:plan.count},(_,i)=>{
  if(checks[i])return checks[i];
  const minutes=cursor;
  cursor+=plan.gap;
  return (minutes>=1440?'次日 ':'')+clock(minutes%1440);
 });
}
function today(){
 const {plan:p,checks}=getDay(),n=Object.keys(checks).length, now=new Date();
 const slots=Array.from({length:p.count},(_,i)=>i);
 const times=schedule(p,checks);
 const next=slots.find(i=>!checks[i]);
 let hint='点杯子记当前时间，忘记打卡可点「补打卡」。';
 if(n)hint='下一杯按最近喝的时间顺延 '+p.gap+' 分钟。';
 if(next===undefined)hint='再次轻点已喝的杯子，可撤销打卡。';
 if(times.some(t=>t.startsWith('次日')))hint='跨日时间仅供参考，零点后按新一天的计划显示。';
 const status=next===undefined?icon('tick')+'今日已完成':'下一杯 '+times[next];
 return `<header><h1>奶昔时光</h1><button data-page="history">${title(now)}　周${'日一二三四五六'[now.getDay()]}${icon('right')}</button></header>
 <section class="hero" aria-live="polite"><img src="./shake.svg" alt="">
 <div class="kicker">今日已喝</div><div class="value"><b>${n*p.ml}</b> <span>/ ${p.ml*p.count} ml</span></div>
 <div class="track">${slots.map(i=>'<i class="'+(i<n?'filled':'')+'"></i>').join('')}</div>
 <div class="stats">${n} / ${p.count} 杯${energy(p,n)}</div></section>
 <div class="bar cupBar"><h2>分杯打卡</h2><div class="status" role="status">${status}</div>
 <button id="alertButton" aria-haspopup="dialog">${icon('bell')}<span>提醒</span></button></div>
 <p id="pushState" role="status" hidden></p><div class="list">${slots.map(i=>`<div class="cupLine"><button class="row ${checks[i]?'done':''}" data-cup="${i}" aria-pressed="${!!checks[i]}">
 <span class="tile">${icon('cup')}</span>
 <span><strong>${times[i]}</strong><small>第 ${i+1} 杯 · ${checks[i]?'已喝':i===next?'下一杯':'预计'}</small></span>
 <span class="amount">${p.ml} ml</span><span class="check">${checks[i]?icon('tick'):''}</span></button>${editButton(i,checks[i])}</div>`).join('')}</div>
 <p class="hint">${hint}</p>`;
}
// All edits use the selected day's plan. Only the actual HH:mm is stored.
function recordCup(day,i,time){
 const r=getDay(day),checks={...r.checks},days={...state.days};
 if(time===null)delete checks[i];else checks[i]=time;
 if(Object.keys(checks).length)days[day]={plan:r.plan,checks};else delete days[day];
 if(!save({...state,days}))return false;
 render();
 return true;
}
function toggle(i){
 const now=new Date();
 if(key(now)!==date){refresh();notify('日期已更新，请重新打卡');return}
 const r=getDay();
 if(recordCup(date,i,r.checks[i]?null:timeNow(now))&&number(getDay())===r.plan.count){
  notify('今日完成 · 共 '+r.plan.ml*r.plan.count+' ml');
 }
}

const editor=$('#editor'),input=$('#actualTime'),note=$('#timeNote');
let editing=null;
function openEditor(i){
 const now=new Date();
 if(date!==key(now)){refresh();notify('日期已更新，请重新选择');return}
 const day=active==='today'?date:selected;
 if(day>date)return;
 const r=getDay(day),before=r.checks[i];
 editing={day,i,before,plan:r.plan};
 const proposed=schedule(r.plan,r.checks)[i];
 input.value=before||(/^[0-9]{2}:[0-9]{2}$/.test(proposed)&&(day<date||proposed<=timeNow(now))
  ?proposed:day<date?clock(r.plan.start+i*r.plan.gap):timeNow(now));
 $('#editorTitle').textContent='第 '+(i+1)+' 杯 · '+(before?'修改时间':'补打卡');
 $('#cupInfo').textContent=day+'　'+r.plan.ml+' ml'+energy(r.plan,1);
 $('#removeCup').hidden=!before;
 $('#saveTime').textContent=before?'保存修改':'确认补打卡';
 updatePreview();
 editor.showModal();
}
function updatePreview(){
 const {day,i}=editing,now=new Date(),t=input.value;
 let error='';
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))error='请选择实际喝的时间。';
 else if(day>key(now)||(day===key(now)&&t>timeNow(now)))error='还没到这个时间，请选择已喝的时间。';
 input.setAttribute('aria-invalid',String(!!error));
 note.classList.toggle('error',!!error);
 if(error){note.textContent=error;return false}
 const r=getDay(day),checks={...r.checks,[i]:t};
 if(day<key(now)){
  note.textContent=state.days[day]?'只更新这一天的记录。':'这一天没有记录，将使用当前分杯计划。';
 }else{
  const next=schedule(r.plan,checks).find((_,j)=>!checks[j]);
  note.textContent=next?'保存后，下一杯预计 '+next:'保存后，今天的奶昔已全部打卡。';
 }
 return true;
}
function commitEdit(remove=false){
 const {day,i,before,plan}=editing,r=getDay(day);
 if(r.checks[i]!==before||r.plan!==plan){
  editor.close();notify('记录有变化，请重新选择');return;
 }
 if(remove){
  if(!before||!confirm('撤销 '+day+' 第 '+(i+1)+' 杯的记录？'))return;
 }else if(!updatePreview())return;
 if(!recordCup(day,i,remove?null:input.value)){
  note.textContent='未能保存，请检查设备存储空间。';
  note.classList.add('error');
  return;
 }
 editor.close();
 refresh();
 notify(remove?'已撤销这一杯':(before?'时间已更新为 ':'已补记 ')+input.value);
}
input.oninput=input.onchange=updatePreview;
$('#timeForm').onsubmit=e=>{e.preventDefault();commitEdit()};
$('#cancelEdit').onclick=()=>editor.close();
$('#removeCup').onclick=()=>commitEdit(true);
function history(){
 const d=new Date(selected+'T12:00:00'),y=d.getFullYear(),m=d.getMonth(),start=new Date(y,m,1),last=new Date(y,m+1,0).getDate();
 const days=Array.from({length:last},(_,i)=>key(new Date(y,m,i+1)));
 const r=getDay(selected),n=number(r);
 return `<header><h1>打卡记录</h1><button data-date="${date}">回到今天</button></header>
 <section class="card month"><div class="between"><button class="back" aria-label="上个月" data-date="${key(new Date(y,m-1,1))}">${icon('right')}</button>
 <b>${y} 年 ${m+1} 月</b><button aria-label="下个月" data-date="${key(new Date(y,m+1,1))}" ${days[last-1]>=date?'disabled':''}>${icon('right')}</button></div>
 <div class="grid">${[...'一二三四五六日'].map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat((start.getDay()+6)%7)}
 ${days.map((k,i)=>{const rec=state.days[k];return `<button class="${k===selected?'selected ':''}${rec?number(rec)===rec.plan.count?'full':'partial':''}" data-date="${k}" ${k>date?'disabled':''}>${i+1}</button>`}).join('')}</div>
 <p class="hint">本月打卡 ${days.filter(k=>state.days[k]).length} 天　·　全部喝完 ${days.filter(k=>state.days[k]&&number(state.days[k])===state.days[k].plan.count).length} 天</p></section>
 <div class="bar"><h2>${title(d)}</h2><span class="status">${n?n+'/'+r.plan.count+' 杯 · '+n*r.plan.ml+' ml'+energy(r.plan,n):''}</span></div>
 <section class="card historyList">${Array.from({length:r.plan.count},(_,i)=>`<div class="summary">第 ${i+1} 杯<span>${r.checks[i]||'未记录'}</span><b>${r.plan.ml} ml</b>${editButton(i,r.checks[i])}</div>`).join('')}</section>
 ${!n&&selected<date?'<p class="hint">这一天还没有记录，补打卡会使用当前分杯计划。</p>':''}`;
}
function plan(){
 const p=state.plan;
 return `<header><h1>分杯计划</h1><button id="reset">恢复默认</button></header>
 <form id="settings"><section class="card">
 <label class="line">首杯计划时间<input required type="time" name="start" value="${clock(p.start)}"></label>
 <label class="line">每杯容量<span><input required type="number" inputmode="numeric" name="ml" min="1" max="999" value="${p.ml}"> ml</span></label>
 <label class="line">每天杯数<select name="count">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${p.count===i+1?'selected':''}>${i+1} 杯</option>`).join('')}</select></label>
 <label class="line">间隔时间<select name="gap">${[15,30,45,60,90,120,150,180].map(a=>`<option value="${a}" ${p.gap===a?'selected':''}>${a} 分钟</option>`).join('')}</select></label>
 <label class="line">整份热量<span><input type="number" inputmode="numeric" name="kcal" min="0" max="9999" placeholder="选填" value="${p.kcal||''}"> 千卡</span></label></section>
 <p class="info">首杯时间仅用于预排。每次打卡后，剩余各杯会按设定间隔重新推算。</p>
 <p class="info">热量按全部杯数均分。请填冲好后整份的热量，包含用来冲泡的牛奶等配料。</p>
 <div class="preview" id="preview" aria-live="polite"></div><button class="primary" id="savePlan">保存计划</button>
 <p class="info">${state.days[date]?'今天已有打卡，新计划明天生效。撤销今天全部打卡后可提前使用。':'保存后从今天开始，过去的记录会保留。'}在「今日」点铃铛可设置提醒。</p>
 <p class="info">记录只保存在本设备。请按包装说明分装冷藏，正常安排其他正餐。</p></form>`;
}
function readPlan(){
 const f=new FormData($('#settings')),[h,m]=f.get('start').split(':').map(Number);
 return {start:h*60+m,ml:+f.get('ml'),count:+f.get('count'),gap:+f.get('gap'),kcal:+f.get('kcal')};
}
function preview(){
 const p=readPlan(),end=p.start+(p.count-1)*p.gap;
 const valid=$('#settings').checkValidity()&&end<1440;
 $('#savePlan').disabled=!valid;
 $('#preview').innerHTML=valid?`<b>预排　${clock(p.start)}${p.count>1?' – '+clock(end):''}　共 ${p.ml*p.count} ml</b>${p.count} 杯 × ${p.ml} ml${p.kcal?' · 每杯约 '+Math.round(p.kcal/p.count)+' 千卡':''}`:(end>=1440?'最后一杯会跨天，请提前开始或缩短间隔。':'请检查时间、容量和热量。');
}
function render(){
 document.querySelectorAll('nav button').forEach(b=>{if(b.dataset.page===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 app.innerHTML=({today,history,plan})[active]();
 if(active==='today')$('#alertButton').onclick=openAlerts;
 syncAlerts();
 if(active==='plan'){
  const form=$('#settings');form.oninput=preview;form.onchange=preview;preview();
  $('#reset').onclick=()=>{for(const [k,v] of Object.entries(baseline))form.elements[k].value=k==='start'?clock(v):v||'';preview()};
  form.onsubmit=e=>{e.preventDefault();preview();if($('#savePlan').disabled)return;
   if(save({...state,plan:readPlan()})){go('today');notify(state.days[date]?'已保存，明天生效':'计划已保存')}};
 }
}
function go(page){active=page;selected=date;render();app.scrollTop=0}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.page)go(b.dataset.page);
 if(b.dataset.cup!==undefined)toggle(+b.dataset.cup);
 if(b.dataset.edit!==undefined)openEditor(+b.dataset.edit);
 if(b.dataset.date){selected=b.dataset.date;render()}
});
function refresh(){
 if(date!==key()){date=key();selected=date;render();app.scrollTop=0}
 else syncAlerts();
}
setInterval(refresh,15000);
window.addEventListener('pageshow',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('storage',e=>{if(e.key===dbKey){if(editor.open){editor.close();notify('记录有变化，请重新选择')}load();render()}});
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
// Keep alert preferences independent of the workbench's cup records.
const alertKey='shakeMoments.alerts.v1', alerts=$('#alerts');
let prefs={}, alarmTimer, dueId, shownEvent;
function readAlerts(){
 try{prefs=JSON.parse(localStorage.getItem(alertKey))||{}}catch{prefs={}}
}
function saveAlerts(patch){
 prefs={...prefs,...patch};
 try{localStorage.setItem(alertKey,JSON.stringify(prefs))}
 catch{$('#systemNote').textContent='设备存储不可用，提醒设置仅本次有效。'}
}
function nextCup(){
 const {plan,checks}=getDay(),times=schedule(plan,checks);
 const i=times.findIndex((_,j)=>!checks[j]);
 if(i<0)return null;
 const time=times[i],at=time.startsWith('次日')?null:new Date(date+'T'+time+':00');
 return {id:date+'-'+i+'-'+time,i,time,at,label:'第 '+(i+1)+' 杯'};
}
function canNotify(){
 return self===top && 'Notification' in window && 'serviceWorker' in navigator
  && typeof Notification.requestPermission==='function'
  && typeof ServiceWorkerRegistration!=='undefined' && 'showNotification' in ServiceWorkerRegistration.prototype;
}
function showOptions(cup,upcoming){
 const enabled=!!prefs.enabled,allowed=canNotify()&&Notification.permission==='granted';
 $('#enabled').checked=enabled;
 $('#nextLabel').textContent=!cup?'今日已完成':!cup.at?'下一杯已跨天，明天打开后按新计划提醒':
  cup.label+' · '+cup.time+(upcoming?'':' 已到时间');
 $('#allowSystem').hidden=pushController.available()||pushController.active()||!enabled||!canNotify()||Notification.permission==='denied';
 $('#allowSystem').textContent=allowed&&prefs.system?'关闭系统通知':'同时开启系统通知';
 $('#systemNote').textContent=pushController.active()||pushController.available()||!enabled?'':!canNotify()?'这里仅支持应用内提示。':
  (allowed&&prefs.system?'系统通知已开启。':Notification.permission==='denied'?'系统通知未获允许。':'')+
  '锁屏或退出后，网页计时可能暂停。';
 $('#lockHelp').hidden=!upcoming;
 shownEvent=upcoming?cup.id:null;
 if(upcoming){
  $('#siri').textContent='“今天 '+cup.time+' 提醒我喝'+cup.label+'奶昔。”';
  $('#exportEvent').textContent='导出 '+cup.time+' 日历提醒';
 }
}
function openAlerts(){
 alerts.showModal();
 refresh();
}
async function sendAlert(cup){
 try{
  const reg=await navigator.serviceWorker.getRegistration();
  if(!reg||!prefs.system||!prefs.enabled||prefs.dismissed===cup.id||key()!==date||nextCup()?.id!==cup.id)return;
  await reg.showNotification('奶昔时光',{body:cup.time+' · '+cup.label+'时间到了',tag:'shake-next',icon:'./icon-192.png'});
 }catch{ /* The in-app alert remains available if the system blocks notifications. */ }
}
function syncAlerts(){
 clearTimeout(alarmTimer);
 const cup=nextCup(),now=Date.now(),upcoming=!!cup?.at&&cup.at>now;
 const button=$('#alertButton');
 if(button){
  button.classList.toggle('on',!!prefs.enabled);
  button.querySelector('span').textContent=prefs.enabled?'已开启':'提醒';
  button.setAttribute('aria-label',prefs.enabled?'到点提醒已开启，点此设置':'设置到点提醒');
 }
 if(alerts.open)showOptions(cup,upcoming);
 pushController.update(cup);
 const due=prefs.enabled&&cup?.at&&!upcoming&&cup.id!==prefs.dismissed;
 $('#due').hidden=!due;
 dueId=due?cup.id:null;
 if(due){
  const text=cup.time+' · '+cup.label+'时间到了';
  if($('#dueText').textContent!==text)$('#dueText').textContent=text;
  if(!pushController.active()&&prefs.system&&now-cup.at<60000&&prefs.sent!==cup.id&&canNotify()&&Notification.permission==='granted'){
   saveAlerts({sent:cup.id});
   sendAlert(cup);
  }
 }
 if(upcoming&&(prefs.enabled||alerts.open))alarmTimer=setTimeout(refresh,cup.at-now);
}
$('#dismissDue').onclick=()=>{saveAlerts({dismissed:dueId});syncAlerts()};
$('#closeAlerts').onclick=()=>alerts.close();
$('#enabled').onchange=e=>{saveAlerts({enabled:e.target.checked});refresh()};
$('#allowSystem').onclick=async()=>{
 try{
  const granted=Notification.permission==='granted';
  const system=granted?!prefs.system:(await Notification.requestPermission())==='granted';
  saveAlerts({system});
  refresh();
 }
 catch{$('#systemNote').textContent='无法申请系统通知，应用内提醒仍有效。'}
};
window.addEventListener('storage',e=>{if(e.key===alertKey){readAlerts();refresh()}});
// One calendar event only. A downloaded event cannot be rescheduled by this page.
function calendarTime(d){return d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'}
$('#exportEvent').onclick=()=>{
 const cup=nextCup();
 if(key()!==date||!cup?.at||cup.id!==shownEvent||cup.at<=Date.now()){refresh();return}
 const name='奶昔时光 · '+cup.label;
 const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shake Moments//Cup Alert//ZH',
  'BEGIN:VEVENT','UID:'+calendarTime(cup.at)+'-cup'+cup.i+'@shake-moments.local',
  'DTSTAMP:'+calendarTime(new Date()),'DTSTART:'+calendarTime(cup.at),
  'DTEND:'+calendarTime(new Date(+cup.at+300000)),'SUMMARY:'+name,'TRANSP:TRANSPARENT',
  'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+name,
  'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
 a.download='奶昔时光-'+date+'-'+cup.time.replace(':','')+'.ics';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
};
readAlerts();
pushController.init();
load();render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify('离线资源未就绪，请联网后重新打开'));
