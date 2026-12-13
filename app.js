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
const getDay=()=>state.days[date]||{plan:state.plan,checks:{}};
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
 let hint='打卡后，从实际时间起每隔 '+p.gap+' 分钟安排一杯。';
 if(n)hint='按最近一次打卡顺延 '+p.gap+' 分钟，点已喝可撤销。';
 if(next===undefined)hint='再次轻点已喝的杯子，可撤销打卡。';
 if(times.some(t=>t.startsWith('次日')))hint='跨日时间仅供参考，零点后按新一天的计划显示。';
 const status=next===undefined?icon('tick')+'今日已完成':icon('clock')+'下一杯 '+times[next];
 return `<header><h1>奶昔时光</h1><button data-page="history">${title(now)}　周${'日一二三四五六'[now.getDay()]}${icon('right')}</button></header>
 <section class="hero" aria-live="polite"><img src="./shake.svg" alt="">
 <div class="kicker">今日已喝</div><div class="value"><b>${n*p.ml}</b> <span>/ ${p.ml*p.count} ml</span></div>
 <div class="track">${slots.map(i=>'<i class="'+(i<n?'filled':'')+'"></i>').join('')}</div>
 <div class="stats">${n} / ${p.count} 杯${energy(p,n)}</div></section>
 <div class="bar"><h2>分杯打卡</h2><div class="status" role="status">${status}</div></div>
 <div class="list">${slots.map(i=>`<button class="row ${checks[i]?'done':''}" data-cup="${i}" aria-pressed="${!!checks[i]}">
 <span class="tile">${icon('cup')}</span>
 <span><strong>${times[i]}</strong><small>第 ${i+1} 杯 · ${checks[i]?'已喝':i===next?'下一杯':'预计'}</small></span>
 <span class="amount">${p.ml} ml</span><span class="check">${checks[i]?icon('tick'):''}</span></button>`).join('')}</div>
 <p class="hint">${hint}</p>`;
}
function toggle(i){
 const now=new Date();
 if(key(now)!==date){refresh();notify('日期已更新，请重新打卡');return}
 const r=getDay(),checks={...r.checks},days={...state.days};
 if(checks[i])delete checks[i];else checks[i]=clock(now.getHours()*60+now.getMinutes());
 if(Object.keys(checks).length)days[date]={plan:r.plan,checks};else delete days[date];
 if(save({...state,days})){render();if(Object.keys(checks).length===r.plan.count)notify('今日完成 · 共 '+r.plan.ml*r.plan.count+' ml')}
}
function history(){
 const d=new Date(selected+'T12:00:00'),y=d.getFullYear(),m=d.getMonth(),start=new Date(y,m,1),last=new Date(y,m+1,0).getDate();
 const days=Array.from({length:last},(_,i)=>key(new Date(y,m,i+1)));
 const r=state.days[selected],n=r?number(r):0;
 return `<header><h1>打卡记录</h1><button data-date="${date}">回到今天</button></header>
 <section class="card month"><div class="between"><button class="back" aria-label="上个月" data-date="${key(new Date(y,m-1,1))}">${icon('right')}</button>
 <b>${y} 年 ${m+1} 月</b><button aria-label="下个月" data-date="${key(new Date(y,m+1,1))}" ${days[last-1]>=date?'disabled':''}>${icon('right')}</button></div>
 <div class="grid">${[...'一二三四五六日'].map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat((start.getDay()+6)%7)}
 ${days.map((k,i)=>{const rec=state.days[k];return `<button class="${k===selected?'selected ':''}${rec?number(rec)===rec.plan.count?'full':'partial':''}" data-date="${k}" ${k>date?'disabled':''}>${i+1}</button>`}).join('')}</div>
 <p class="hint">本月打卡 ${days.filter(k=>state.days[k]).length} 天　·　全部喝完 ${days.filter(k=>state.days[k]&&number(state.days[k])===state.days[k].plan.count).length} 天</p></section>
 <div class="bar"><h2>${title(d)}</h2><span class="status">${r?n+'/'+r.plan.count+' 杯 · '+n*r.plan.ml+' ml'+energy(r.plan,n):''}</span></div>
 <section class="card">${r?Object.entries(r.checks).map(([i,time])=>`<div class="summary">第 ${+i+1} 杯<span>${time} 已喝</span><b>${r.plan.ml} ml</b></div>`).join(''):'<p class="empty">这一天还没有打卡记录</p>'}</section>`;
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
 <p class="info">${state.days[date]?'今天已有打卡，新计划明天生效。撤销今天全部打卡后可提前使用。':'保存后从今天开始，过去的记录会保留。'}时间仅在应用内显示。</p>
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
 if(b.dataset.date){selected=b.dataset.date;render()}
});
function refresh(){
 if(date!==key()){date=key();selected=date;render();app.scrollTop=0}
}
setInterval(refresh,15000);
window.addEventListener('pageshow',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('storage',e=>{if(e.key===dbKey){load();render()}});
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
load();render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify('离线资源未就绪，请联网后重新打开'));
