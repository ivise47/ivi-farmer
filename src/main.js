import './style.css';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor, registerPlugin } from '@capacitor/core';
const Downloads = registerPlugin('Downloads');

const KEY='ivi-farmer-data-v2';
const base={plants:[],supplies:[],tasks:[],locations:['خانه','باغ'],theme:'light',archivedPlants:[],reminders:true,fontScale:1};
let data=load(), section='plants', selected=null, modal=null, filter='all', panel=null, photoViewer=null;
let backupNotice='', csvNotice='';
function load(){try{const old=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('ivi-farmer-data-v1')||'{}');return {...base,...old,plants:(old.plants||[]).map(p=>({...p,logs:p.logs||[],photos:p.photos||[],issues:p.issues||[],harvests:p.harvests||[],uses:p.uses||[]}))}}catch{return structuredClone(base)}}
function save(){localStorage.setItem(KEY,JSON.stringify(data))}
async function saveExportFile(fileName,mimeType,content){
 if(Capacitor.isNativePlatform()){
  const bytes=new TextEncoder().encode(content);let binary='';
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return Downloads.saveFile({fileName,mimeType,dataBase64:btoa(binary)});
 }
 const url=URL.createObjectURL(new Blob([content],{type:mimeType})),link=document.createElement('a');
 link.href=url;link.download=fileName;document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);return {web:true};
}
const $=s=>document.querySelector(s), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const faDate=d=>d?new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium'}).format(new Date(d+'T12:00:00')):'بدون تاریخ';
const nav=[['plants','گیاهان و درختان','🌿'],['supplies','کودها و سموم','🧴'],['tasks','یادداشت‌ها و کارها','📝'],['settings','تنظیمات','⚙️']];
function heading(k,t,a=''){return `<div class="page-heading"><div><span class="eyebrow">${k}</span><h1>${t}</h1></div>${a}</div>`}
const treeSprites={
 'سیب':0,'گلابی':1,'گیلاس':2,'آلبالو':3,'هلو':4,'شلیل':5,'زردآلو':6,'آلو':7,
 'گردو':8,'بادام':9,'شکوفه بادام':9,'پسته':10,'انار':11,'انجیر':12,'انگور':13,
 'پرتقال':14,'نارنج':14,'نارنگی':15,'لیمو':16,'زیتون':17,'خرمالو':18,
 'توت':19,'توت سفید':19,'توت سیاه':19
};
const treePngs={0:'apple',1:'pear',2:'cherry',3:'sour-cherry',4:'peach',5:'nectarine',6:'apricot',7:'plum',8:'walnut',9:'almond',10:'pistachio',11:'pomegranate',12:'fig',13:'grape',14:'orange',15:'mandarin',16:'lemon',17:'olive',18:'persimmon',19:'mulberry'};
function img(p){
 if(p.image)return '<img src="'+p.image+'" alt="'+esc(p.name||'')+'">';
 let n=(p.name||'').trim();if(n.startsWith('درخت '))n=n.slice(5);n=n.replace(/\s+(شماره\s*)?\d+$/,'').trim();
 if(p.type==='tree'&&treeSprites[n]!==undefined){
  const i=treeSprites[n],col=i%5,row=Math.floor(i/5),x=col*25,y=row*(100/3),slug=treePngs[i];
  return '<span class="tree-art-wrap"><img class="tree-png-art" src="/assets/trees/'+slug+'.png" alt="'+esc(p.name||n)+'" loading="lazy"></span>';
 }
 const leaves='<svg class="plant-vector" viewBox="0 0 100 110" role="img" aria-label="'+esc(n)+'" xmlns="http://www.w3.org/2000/svg"><path d="M50 95 C49 70 48 42 50 18" stroke="#3e8051" stroke-width="4" fill="none"/><path d="M50 72 C15 73 15 44 29 38 C42 38 49 53 50 72Z M50 59 C81 60 86 34 70 27 C57 28 51 43 50 59Z M50 44 C28 41 30 17 43 14 C52 17 54 31 50 44Z" fill="#5f9b65"/></svg>';
 return p.type==='tree'?'<span class="tree-sprite tree-sprite-fallback" role="img" aria-label="درخت"></span>':leaves;
}
function picker(name,value,options,cls=''){return '<div class="custom-picker '+cls+'"><input type="hidden" name="'+name+'" value="'+esc(value)+'"><button type="button" class="picker-trigger" data-picker="'+name+'">'+esc((options.find(x=>x[0]===value)||options[0]||['','انتخاب'])[1])+' <span>⌄</span></button><div class="picker-options" hidden>'+options.map(([v,t])=>'<button type="button" data-pick-value="'+esc(v)+'">'+esc(t)+'</button>').join('')+'</div></div>'}
function render(){
 document.documentElement.dataset.theme=data.theme;document.documentElement.style.setProperty('--font-scale',String(data.fontScale||1));
 $('#app').innerHTML=`<div class="app-shell"><header class="topbar"><div class="brand"><div class="brand-copy"><strong>IVI Farmer</strong><small>همراه سبز خانه و باغ</small></div></div></header><main>${section==='plants'?plantsPage():section==='supplies'?suppliesPage():section==='tasks'?tasksPage():settingsPage()}</main><nav class="bottom-nav">${nav.map(([id,l,i])=>`<button class="nav-item ${section===id?'active':''}" data-sec="${id}"><b>${i}</b><span>${l}</span></button>`).join('')}</nav><footer class="app-footer">IVI Farmer · Mahdi Rahimi</footer>${modal?modalView():''}${photoViewer!==null?photoViewerView():''}</div>`;
 bind();
}
function plantsPage(){
 if(selected)return plantPage();
 const loc=data.currentLocation||'همه مکان‌ها', list=data.plants.filter(p=>!p.archived&&(loc==='همه مکان‌ها'||p.location===loc));
 return heading('فضای سبز تو','گیاهان و درختان','<button class="primary-button" data-act="plant-add">＋ افزودن</button>')+
 `<div class="location-row"><label>مکان</label>${picker('locationFilter',loc,[['همه مکان‌ها','همه مکان‌ها'],...data.locations.map(x=>[x,x])],'location-picker')}<button class="soft-button" data-act="location-add">＋ مکان</button></div><div class="home-summary"><span>${list.length} مورد در ${esc(loc)}</span><span>${list.filter(p=>p.watering?.active).length} برنامه آبیاری فعال</span></div>`+
 (list.length?`<div class="card-grid">${list.map(p=>{const number=plantNumber(p);return `<button class="plant-card" data-open="${p.id}"><div class="plant-art">${img(p)}</div><strong>${esc(p.name)}${number?` <small class="item-number">شماره ${number}</small>`:''}</strong><span>${esc(p.location)}</span><small>${p.watering?.active?'💧 '+nextWater(p):''}</small></button>`}).join('')}</div>`:'<div class="empty-card"><div class="empty-icon">🪴</div><h3>هنوز گیاهی ثبت نکرده‌ای</h3><p>اولین گیاه یا درختت را اضافه کن.</p><button class="primary-button" data-act="plant-add">＋ افزودن گیاه یا درخت</button></div>');
}
function plantNumber(p){const group=data.plants.filter(x=>!x.archived&&x.name.trim()===p.name.trim()&&x.type===p.type&&x.location===p.location);return group.length>1?group.findIndex(x=>x.id===p.id)+1:null}
function nextWater(p){if(!p.watering?.active)return 'خاموش';const w=p.watering;const start=new Date((w.next||w.startDate||today())+'T12:00:00');return faDate(start.toISOString().slice(0,10))}
function plantPage(){
 const p=data.plants.find(x=>x.id===selected);if(!p){selected=null;panel=null;return plantsPage()}if(panel)return plantPanelPage(p);
 const logs=[...(p.logs||[])].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 const linked=(p.uses||[]).map(u=>{const s=data.supplies.find(x=>x.id===u.supplyId);return s?{...u,name:s.name,kind:s.kind}:u});
 return `<button class="back-button" data-act="back">← بازگشت</button><div class="detail-hero"><div class="detail-plant-art">${img(p)}</div><div><span class="eyebrow">${p.type==='tree'?'درخت باغی':'گیاه خانگی'}</span><h1>${esc(p.name)}${plantNumber(p)?` <small class="item-number">شماره ${plantNumber(p)}</small>`:''}</h1><p>${esc(p.location)} · ${p.age?esc(p.age)+' ساله':'سن ثبت نشده'}</p><small>${p.planted? 'تاریخ کاشت/خرید: '+faDate(p.planted):''}</small></div></div>
 <div class="detail-grid">
 <button class="detail-tile" data-act="watering">💧<strong>آبیاری</strong><small>${p.watering?.active?'هر '+p.watering.days+' روز':'تنظیم نشده'}</small></button>
 <button class="detail-tile" data-act="water-done">✓<strong>آبیاری شد</strong><small>ثبت با یک لمس</small></button>
 <button class="detail-tile" data-panel="use-supply">🧴<strong>افزودن کود/سم</strong><small>${linked.length} مورد ثبت‌شده</small></button>
 <button class="detail-tile" data-panel="log">＋<strong>ثبت فعالیت</strong><small>هرس، خاک و...</small></button>
 <button class="detail-tile" data-panel="photo">📷<strong>عکس رشد</strong><small>${(p.photos||[]).length} تصویر</small></button>
 <button class="detail-tile" data-panel="issue">🩺<strong>آفت و مشکل</strong><small>${(p.issues||[]).length} مورد</small></button>
 <button class="detail-tile" data-panel="harvest">🧺<strong>برداشت محصول</strong><small>${(p.harvests||[]).length} ثبت</small></button>
 <button class="detail-tile" data-panel="plant-note">📝<strong>یادداشت</strong><small>مرتبط با این گیاه</small></button>
 </div>
 ${p.description?`<div class="info-card"><b>توضیحات</b><p>${esc(p.description)}</p></div>`:''}
 ${p.watering?`<div class="info-card"><b>برنامه آبیاری</b><p>${p.watering.active?'هر '+p.watering.days+' روز · ساعت '+esc(p.watering.time||'08:00'):'آبیاری متوقف است'} · ${p.watering.next? 'نوبت بعدی: '+faDate(p.watering.next):''}</p><button class="soft-button" data-act="watering-stop">${p.watering.active?'توقف آبیاری':'فعال‌سازی آبیاری'}</button></div>`:''}
 <div class="section-subhead"><h2>کودها و سموم استفاده‌شده</h2></div>${linked.length?linked.map(u=>`<div class="log-item"><span>${u.kind==='pesticide'?'🧴':'🌱'}</span><div><strong>${esc(u.name)}</strong><small>مصرف: ${faDate(u.date)} · نوبت بعدی: ${faDate(u.next)}</small><p>${esc(u.note||'')}</p></div></div>`).join(''):'<div class="quiet-empty">هنوز موردی متصل نشده است.</div>'}
 <div class="section-subhead"><h2>گالری رشد</h2></div>${(p.photos||[]).length?`<div class="photo-grid">${p.photos.map(x=>`<img src="${x.data}" alt="${faDate(x.date)}">`).join('')}</div>`:'<div class="quiet-empty">هنوز عکسی ثبت نشده است.</div>'}
 <div class="section-subhead"><h2>آفات و مشکلات ثبت‌شده</h2></div>${(p.issues||[]).map(x=>`<div class="log-item"><span>⚠️</span><div><strong>${esc(x.title)}</strong><small>${faDate(x.date)}</small><p>${esc(x.note)}</p></div></div>`).join('')||'<div class="quiet-empty">موردی ثبت نشده است.</div>'}
 ${p.type==='tree'?'<div class="section-subhead"><h2>برداشت محصول</h2></div>':''}${(p.harvests||[]).map(x=>`<div class="log-item"><span>🧺</span><div><strong>${esc(x.amount)} ${esc(x.unit)}</strong><small>${faDate(x.date)} · ${esc(x.quality||'')}</small><p>${esc(x.note||'')}</p></div></div>`).join('')}
 <div class="section-subhead"><h2>تاریخچه فعالیت‌ها</h2></div>${logs.length?logs.map(l=>`<div class="log-item"><span>•</span><div><strong>${esc(l.kind)}</strong><small>${faDate(l.date)}</small><p>${esc(l.note||'')}</p></div></div>`).join(''):'<div class="quiet-empty">هنوز فعالیتی ثبت نشده است.</div>'}
 <button class="danger-button" data-act="archive-plant">انتقال به بایگانی</button>`;
}
function panelTitle(k){return ({'use-supply':'کودها و سموم','log':'فعالیت‌ها','photo':'گالری عکس درخت','issue':'آفات و مشکلات','harvest':'برداشت محصول','plant-note':'یادداشت‌های گیاه'})[k]||'تاریخچه'} 
function plantPanelPage(p){
 const linked=(p.uses||[]).map(u=>{const s=data.supplies.find(x=>x.id===u.supplyId);return {...u,name:s?.name||u.name||'محصول حذف‌شده',kind:s?.kind||u.kind||'fertilizer'}});
 let items=[];
 if(panel==='use-supply')items=linked.map(x=>({icon:x.kind==='pesticide'?'🧴':'🌱',title:x.name,meta:'مصرف: '+faDate(x.date)+' · نوبت بعدی: '+faDate(x.next),note:x.note}));
 if(panel==='issue')items=(p.issues||[]).map(x=>({icon:'⚠️',title:x.title,meta:faDate(x.date),note:x.note,image:x.image}));
 if(panel==='log')items=(p.logs||[]).map(x=>({icon:'•',title:x.kind,meta:faDate(x.date),note:x.note}));
 if(panel==='photo')items=(p.photos||[]).map((x,i)=>({icon:'📷',title:'عکس '+(i+1),meta:faDate(x.date),note:x.note,image:x.data,photoIndex:i}));
 if(panel==='harvest')items=(p.harvests||[]).map(x=>({icon:'🧺',title:(x.amount||'')+' '+(x.unit||''),meta:faDate(x.date)+' · '+(x.quality||''),note:x.note}));
 if(panel==='plant-note')items=data.tasks.filter(x=>x.plantId===p.id&&x.kind==='note').map(x=>({icon:'📝',title:x.title,meta:faDate(x.date),note:x.note}));
 if(panel==='watering')items=(p.logs||[]).filter(x=>String(x.kind||'').includes('آبیاری')).map(x=>({icon:'💧',title:x.kind,meta:faDate(x.date),note:x.note}));
 const addLabel=panel==='photo'?'افزودن عکس':panel==='issue'?'افزودن آفت':panel==='use-supply'?'افزودن کود یا سم':panel==='harvest'?'ثبت برداشت':panel==='plant-note'?'افزودن یادداشت':'افزودن فعالیت';
 return '<button class="back-button" data-act="panel-back">← بازگشت به پرونده</button><div class="page-heading"><div><span class="eyebrow">'+esc(p.name)+'</span><h1>'+panelTitle(panel)+'</h1></div><button class="primary-button" data-act="panel-add">＋ '+addLabel+'</button></div><div class="history-count">'+items.length+' مورد ثبت‌شده</div>'+
 (items.length?'<div class="history-grid">'+items.map((x,i)=>'<button type="button" class="history-card" '+(x.photoIndex!==undefined?'data-photo-index="'+x.photoIndex+'"':'')+'><span class="history-card-icon">'+(x.image&&panel==='photo'?'<img src="'+x.image+'" alt="">':esc(x.icon))+'</span><strong>'+esc(x.title)+'</strong><small>'+esc(x.meta)+'</small>'+(x.note?'<p>'+esc(x.note)+'</p>':'')+'</button>').join('')+'</div>':'<div class="quiet-empty">هنوز موردی ثبت نشده است.</div>');
}
function photoViewerView(){const p=data.plants.find(x=>x.id===selected),x=p?.photos?.[photoViewer];if(!x)return '';return '<div class="photo-viewer" data-viewer-close><div class="photo-viewer-panel"><button type="button" class="close-button" data-viewer-close>×</button><img src="'+x.data+'" alt="عکس درخت"><div class="photo-viewer-caption"><strong>عکس '+(photoViewer+1)+'</strong><small>'+faDate(x.date)+'</small><p>'+esc(x.note||'توضیحی برای این عکس ثبت نشده است.')+'</p></div><div class="photo-viewer-actions"><button type="button" class="soft-button" data-photo-prev>عکس قبلی</button><button type="button" class="soft-button" data-photo-next>عکس بعدی</button></div></div></div>'}
function suppliesPage(){
 const list=data.supplies.filter(s=>filter==='all'||s.kind===filter);
 return heading('کتابخانه مراقبت','کودها و سموم','<button class="primary-button" data-act="supply-add">＋ افزودن</button>')+`<div class="filter-pills"><button class="pill ${filter==='all'?'active':''}" data-filter="all">همه</button><button class="pill ${filter==='fertilizer'?'active':''}" data-filter="fertilizer">کود و مکمل</button><button class="pill ${filter==='pesticide'?'active':''}" data-filter="pesticide">سموم</button></div>`+(list.length?`<div class="card-grid">${list.map(s=>`<article class="supply-card"><div class="supply-art ${s.kind==='pesticide'?'pesticide-art':'fertilizer-art'}"><span>${s.kind==='pesticide'?'🧴':'🧪'}</span><small>${s.kind==='pesticide'?'سم':'کود و مکمل'}</small></div><strong>${esc(s.name)}</strong><span>${s.kind==='pesticide'?'سم':'کود و مکمل'}</span><p>${esc(s.description)}</p><button class="soft-button" data-supply-del="${s.id}">حذف از فهرست</button></article>`).join('')}</div>`:'<div class="quiet-empty">موردی در این دسته ثبت نشده است.</div>');
}
function tasksPage(){
 const pending=data.tasks.filter(t=>!t.done),done=data.tasks.filter(t=>t.done);
 return heading('برنامه‌ریزی ساده','یادداشت‌ها و کارها','<button class="primary-button" data-act="task-add">＋ ثبت مورد</button>')+`<div class="task-summary"><span>در انتظار انجام</span><strong>${pending.length}</strong></div><div class="section-subhead"><h2>امروز و آینده</h2></div>`+(pending.length?`<div class="card-grid task-grid">${pending.map(taskCard).join('')}</div>`:'<div class="quiet-empty">موردی برای انجام باقی نمانده است.</div>')+(done.length?'<div class="section-subhead"><h2>انجام‌شده‌ها</h2></div>'+`<div class="card-grid task-grid">${done.map(taskCard).join('')}</div>`:'');
}
function taskCard(t){const p=data.plants.find(p=>p.id===t.plantId),kind=t.kind||(String(t.title||'').startsWith('یادداشت')?'note':'task');return `<article class="task-card task-grid-card ${kind==='note'?'note-card':'work-card'} ${t.done?'is-done':''}"><div class="task-card-art">${kind==='note'?'📝':'☑️'}</div><div class="task-card-content">${p?'<small class="linked-plant">🌿 '+esc(p.name)+'</small>':''}<strong>${esc(t.title)}</strong><small>${faDate(t.date)}</small><p>${esc(t.note||'')}</p><div class="task-card-actions"><button class="check-button" data-toggle="${t.id}" aria-label="انجام شد">${t.done?'✓':''}</button><button class="more-button" data-task-edit="${t.id}">ویرایش ···</button></div></div></article>`}
function settingsPage(){return heading('تنظیمات','تنظیمات')+`<div class="settings-group"><h2>ظاهر و اعلان‌ها</h2><div class="setting-row"><div><strong>پوسته برنامه</strong><small>روشن یا تاریک</small></div>${picker('theme',data.theme,[['light','روشن'],['dark','تاریک']])}</div><div class="setting-row font-setting"><div><strong>اندازه نوشته‌ها</strong><small>کوچک تا بزرگ</small></div><input id="font-scale" type="range" min="0.9" max="1.25" step="0.05" value="${data.fontScale||1}"><strong>${Math.round((data.fontScale||1)*100)}٪</strong></div><div class="setting-row"><div><strong>یادآوری‌ها</strong><small>اعلان آبیاری و کارهای زمان‌دار</small></div><input id="reminders" type="checkbox" ${data.reminders?'checked':''}></div><button class="setting-button" data-act="notify-test">فعال‌سازی مجوز اعلان‌ها</button></div><div class="settings-group"><h2>مدیریت اطلاعات</h2><button class="setting-button" data-act="backup">ذخیره پشتیبان کامل در دانلودها <span>↓</span></button><small class="download-status">${backupNotice?esc(backupNotice):'فایل پشتیبان پس از تهیه در پوشه دانلودها قرار می‌گیرد.'}</small><button class="setting-button" data-act="restore">بازیابی پشتیبان <span>↑</span></button><input id="restore-file" type="file" accept="application/json" hidden><button class="setting-button" data-act="archive">گیاهان بایگانی‌شده <span>›</span></button><button class="setting-button" data-act="export-csv">ذخیره خروجی فهرست گیاهان (CSV) <span>↓</span></button><small class="download-status">${csvNotice?esc(csvNotice):'فایل خروجی فهرست گیاهان در پوشه دانلودها ذخیره می‌شود.'}</small></div><div class="about-card"><div class="brand-mark">ivi</div><strong>IVI Farmer</strong><span>نسخه ۱.۲.۳</span><small>توسعه‌دهنده: Mahdi Rahimi</small><a class="repo-link" href="https://github.com/ivise47/ivi-farmer" target="_blank" rel="noopener noreferrer">مشاهده مخزن برنامه در GitHub ↗</a><p>اطلاعات و تصاویر روی همین دستگاه ذخیره می‌شوند؛ بدون حساب کاربری و سرور.</p></div>`}
function field(l,n,t='text',a=''){
 const icon=t==='date'?'▦':t==='time'?'◷':t==='file'?'＋':t==='number'?'＃':t==='email'?'✉':'✦';
 const compact=['date','time','number','file'].includes(t);
 return `<label class="form-field ${compact?'field-compact':''} field-${t}"><span class="field-label"><i aria-hidden="true">${icon}</i>${l}</span><input name="${n}" type="${t}" ${a}></label>`
}
function area(l,n){return `<label class="form-field field-area"><span class="field-label"><i aria-hidden="true">✎</i>${l}</span><textarea name="${n}" placeholder="اینجا بنویس…"></textarea></label>`}
function selectField(l,n,opts){return `<label class="form-field field-select"><span class="field-label"><i aria-hidden="true">⌄</i>${l}</span>${picker(n,opts[0]?.[0]??'',opts)}</label>`}
function open(title,body,submit,fn){modal={title,body,submit,fn};render()}
function modalView(){return `<div class="modal-backdrop" data-close><form class="modal" id="modal-form"><div class="modal-head"><h2>${modal.title}</h2><button type="button" class="close-button" data-close>×</button></div><div class="modal-body">${modal.body}</div><button class="primary-button modal-submit">${modal.submit}</button></form></div>`}
async function schedulePlant(p){
 if(!p.watering?.active||!data.reminders)return;
 if(Capacitor.isNativePlatform()){try{let perm=await LocalNotifications.checkPermissions();if(perm.display!=='granted')perm=await LocalNotifications.requestPermissions();if(perm.display!=='granted')return}catch{return}}
 const w=p.watering;if(!w.next)return;
 const when=new Date(w.next+'T'+(w.time||'08:00')+':00');
 if(when.getTime()<Date.now())return;
 LocalNotifications.schedule({notifications:[{id:Math.abs(hash(p.id)),title:'زمان آبیاری 🌱',body:'یادت نرود '+p.name+' را آبیاری کنی.',schedule:{at:when},extra:{plantId:p.id}}]}).catch(()=>{});
}
function hash(s){let h=0;for(let i=0;i<s.length;i++)h=((h<<5)-h)+s.charCodeAt(i)|0;return Math.abs(h)||1}
async function rescheduleReminders(){if(!data.reminders)return;for(const p of data.plants){if(p.watering?.active)await schedulePlant(p)}}
function bind(){
 document.querySelectorAll('.tree-png-art').forEach(im=>im.onerror=()=>{im.style.display='none';if(im.nextElementSibling)im.nextElementSibling.style.display='block'});
 document.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{section=b.dataset.sec;selected=null;render()});
 document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act));
 document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{selected=b.dataset.open;panel=null;history.pushState({ivi:true},'',location.pathname+'#plant');render()});
 document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{panel=b.dataset.panel;history.pushState({ivi:true},'',location.pathname+'#'+panel);render()});
 document.querySelectorAll('[data-photo-index]').forEach(b=>b.onclick=()=>{photoViewer=Number(b.dataset.photoIndex);history.pushState({ivi:true},'',location.pathname+'#photo-view');render()});
 document.querySelectorAll('[data-viewer-close]').forEach(b=>b.onclick=e=>{if(e.target.closest('[data-viewer-close]')){photoViewer=null;history.back();render()}});
 document.querySelectorAll('[data-photo-prev]').forEach(b=>b.onclick=()=>{const p=data.plants.find(x=>x.id===selected);if(p?.photos?.length){photoViewer=(photoViewer+p.photos.length-1)%p.photos.length;render()}});
 document.querySelectorAll('[data-photo-next]').forEach(b=>b.onclick=()=>{const p=data.plants.find(x=>x.id===selected);if(p?.photos?.length){photoViewer=(photoViewer+1)%p.photos.length;render()}});
 document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;render()});
 document.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>{const t=data.tasks.find(x=>x.id===b.dataset.toggle);if(t){t.done=!t.done;save();render()}});
 document.querySelectorAll('[data-task-edit]').forEach(b=>b.onclick=()=>{const t=data.tasks.find(x=>x.id===b.dataset.taskEdit);if(t)open('ویرایش یادداشت/کار',field('عنوان','title','text',`value="${esc(t.title)}"`)+field('تاریخ','date','date',`value="${t.date||''}"`)+area('توضیحات','note'),'ذخیره',f=>{t.title=f.get('title');t.date=f.get('date');t.note=f.get('note')})});
 document.querySelectorAll('[data-supply-del]').forEach(b=>b.onclick=()=>{if(confirm('این مورد از کتابخانه حذف شود؟ سوابق مصرف حفظ می‌شوند.')){data.supplies=data.supplies.filter(s=>s.id!==b.dataset.supplyDel);save();render()}});
 
 
 const rem=$('#reminders');if(rem)rem.onchange=()=>{data.reminders=rem.checked;save()};const fs=$('#font-scale');if(fs)fs.oninput=()=>{data.fontScale=Number(fs.value);document.documentElement.style.setProperty('--font-scale',String(data.fontScale));save();const out=fs.parentElement.querySelector('.font-value');if(out)out.textContent=Math.round(data.fontScale*100)+'٪'};
 document.querySelectorAll('[data-task-kind]').forEach(b=>b.onclick=()=>{const wrap=b.closest('.task-kind-picker');wrap.querySelector('input[name="kind"]').value=b.dataset.taskKind;wrap.querySelectorAll('[data-task-kind]').forEach(x=>x.classList.toggle('active',x===b))});
 document.querySelectorAll('[data-picker]').forEach(b=>b.onclick=()=>{const box=b.closest('.custom-picker'),opts=box.querySelector('.picker-options');document.querySelectorAll('.picker-options').forEach(x=>{if(x!==opts)x.hidden=true});opts.hidden=!opts.hidden});
 document.querySelectorAll('[data-pick-value]').forEach(b=>b.onclick=()=>{const box=b.closest('.custom-picker'),input=box.querySelector('input[type=hidden]'),trigger=box.querySelector('.picker-trigger');input.value=b.dataset.pickValue;trigger.innerHTML=b.textContent+' <span>⌄</span>';box.querySelector('.picker-options').hidden=true;if(input.name==='locationFilter'){data.currentLocation=input.value;save();render()}else if(input.name==='theme'){data.theme=input.value;save();render()}});
 const form=$('#modal-form');if(form)form.onsubmit=e=>{e.preventDefault();const fd=new FormData(form),fn=modal.fn;modal=null;fn(fd);save();render()};
}
async function act(a){
 const p=data.plants.find(x=>x.id===selected);
 if(a==='theme'){data.theme=data.theme==='light'?'dark':'light'}
 if(a==='back'){selected=null;panel=null;history.back()}
 if(a==='panel-back'){panel=null;history.back()}
 if(a==='panel-add'){const action=panel; if(action==='photo')a='photo';else if(action==='issue')a='issue';else if(action==='use-supply')a='use-supply';else if(action==='harvest')a='harvest';else if(action==='plant-note')a='plant-note';else a='log'}
 if(a==='plant-add')open('افزودن گیاه یا درخت',`<div class="form-intro"><span class="form-intro-icon">🌱</span><div><strong>پرونده تازه بساز</strong><small>اطلاعات اصلی را وارد کن؛ بقیه را هر زمان خواستی تکمیل کن.</small></div></div>`+field('نام گیاه یا گونه','name','text','placeholder="مثلاً سیب، پتوس، رز…" required')+`<div class="form-pair">`+selectField('نوع','type',[['plant','🌿 گیاه خانگی'],['tree','🌳 درخت باغی']])+selectField('مکان','location',data.locations.map(x=>[x,'📍 '+x]))+`</div><div class="form-pair">`+field('سن (سال)','age','number','min="0" placeholder="اختیاری"')+field('تاریخ کاشت یا خرید','planted','date')+`</div><div class="form-section-label">جزئیات بیشتر <small>اختیاری</small></div>`+area('توضیحات تکمیلی','description')+`<div class="upload-panel"><span>📷</span><div><b>تصویر گیاه یا درخت</b><small>از دوربین یا گالری انتخاب کن</small></div></div>`+field('انتخاب تصویر','image','file','accept="image/*"'),'ثبت پرونده',f=>{const file=f.get('image');const add=image=>{data.plants.push({id:uid(),name:f.get('name'),type:f.get('type'),location:f.get('location'),age:f.get('age'),planted:f.get('planted'),description:f.get('description'),image,logs:[],photos:[],issues:[],harvests:[],uses:[]})};if(file?.size){readImage(file,add)}else add('')});
 if(a==='location-add')open('افزودن مکان',field('نام مکان','name'),'افزودن',f=>{const n=f.get('name').trim();if(n&&!data.locations.includes(n))data.locations.push(n)});
 if(a==='supply-add')open('افزودن کود یا سم',`<div class="form-intro"><span class="form-intro-icon">🧴</span><div><strong>ثبت محصول جدید</strong><small>کود، مکمل یا سم مورد استفاده‌ات را به کتابخانه اضافه کن.</small></div></div>`+field('نام محصول','name','text','placeholder="نام محصول را بنویس…" required')+`<div class="form-section-label">دسته‌بندی محصول</div><div class="form-pair">`+selectField('نوع محصول','kind',[['fertilizer','🌿 کود و مکمل'],['pesticide','🛡️ سم']])+`<div class="form-hint-card"><b>کتابخانه شخصی</b><small>محصولات اینجا ذخیره می‌شوند تا بعداً به گیاه یا درخت وصل شوند.</small></div></div>`+area('توضیحات و روش مصرف','description')+`<div class="upload-panel"><span>🖼️</span><div><b>تصویر بسته‌بندی</b><small>اختیاری؛ برای شناسایی سریع‌تر</small></div></div>`+field('انتخاب تصویر','image','file','accept="image/*"'),'ثبت محصول',f=>{const file=f.get('image');const add=image=>data.supplies.push({id:uid(),name:f.get('name'),kind:f.get('kind'),description:f.get('description'),image});if(file?.size)readImage(file,add);else add('')});
 if(a==='task-add')open('ثبت یادداشت یا کار',`<div class="form-intro"><span class="form-intro-icon">🗒️</span><div><strong>چیزی را از قلم ننداز</strong><small>یک کار برای انجام دادن یا یادداشتی برای نگهداری ثبت کن.</small></div></div><div class="task-kind-picker"><input type="hidden" name="kind" value="task"><button type="button" class="task-kind-option active" data-task-kind="task"><span class="kind-icon">✓</span><strong>کار</strong><small>کاری که باید انجام شود</small></button><button type="button" class="task-kind-option" data-task-kind="note"><span class="kind-icon">✎</span><strong>یادداشت</strong><small>چیزی برای ثبت و نگهداری</small></button></div>`+field('عنوان','title','text','placeholder="عنوان کوتاه و روشن…" required')+`<div class="form-pair">`+field('تاریخ (اختیاری)','date','date')+selectField('اتصال به گیاه','plant',[['','بدون اتصال'],...data.plants.filter(x=>!x.archived).map(x=>[x.id,x.name+' · '+x.location])])+`</div>`+area('توضیحات','note'),'ثبت',f=>{const q=data.plants.find(x=>x.id===f.get('plant'));data.tasks.push({id:uid(),kind:f.get('kind'),title:f.get('title'),date:f.get('date'),note:f.get('note'),plantId:q?.id,plantName:q?.name,done:false})});
 if(a==='watering')open('برنامه آبیاری',field('فاصله آبیاری (روز)','days','number',`min="1" required value="${p.watering?.days||3}"`)+selectField('شروع از','start',[['yesterday','دیروز'],['today','امروز'],['tomorrow','فردا']])+field('ساعت یادآوری','time','time',`value="${p.watering?.time||'08:00'}"`)+`<label class="shared-watering"><input type="checkbox" name="applyGarden"> اعمال همین برنامه برای همه ${p.type==='tree'?'درختان':'گیاهان'} «${esc(p.name)}» در مکان «${esc(p.location)}»</label>`,'ذخیره برنامه',f=>{const d=Number(f.get('days')),start=new Date();start.setDate(start.getDate()+({yesterday:-1,today:0,tomorrow:1}[f.get('start')])+d);const watering={active:true,days:d,time:f.get('time'),start:f.get('start'),next:start.toISOString().slice(0,10),shared:!!f.get('applyGarden')};const targets=f.get('applyGarden')?data.plants.filter(x=>!x.archived&&x.type===p.type&&x.name.trim()===p.name.trim()&&x.location===p.location):[p];targets.forEach(x=>{x.watering={...watering};schedulePlant(x)})});
 if(a==='watering-stop'){p.watering=p.watering||{};p.watering.active=!p.watering.active;if(p.watering.active)schedulePlant(p)}
 if(a==='water-done'){if(!p.watering?.active){alert('ابتدا برنامه آبیاری را تنظیم کن.')}else{const date=today();p.logs.push({kind:'آبیاری',date,note:'ثبت با یک لمس'});const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+Number(p.watering.days));p.watering.next=d.toISOString().slice(0,10);schedulePlant(p)}}
 if(a==='log')open('ثبت فعالیت',selectField('نوع فعالیت','kind',[['آبیاری','آبیاری'],['کوددهی','کوددهی'],['سم‌پاشی','سم‌پاشی'],['هرس','هرس'],['تعویض خاک','تعویض خاک'],['برداشت','برداشت'],['سایر','سایر']])+field('تاریخ','date','date',`value="${today()}"`)+area('توضیحات','note'),'ثبت',f=>p.logs.push({kind:f.get('kind'),date:f.get('date'),note:f.get('note')}));
 if(a==='use-supply')open('اتصال کود یا سم به گیاه',selectField('انتخاب از کتابخانه','supply',data.supplies.map(s=>[s.id,s.name]))+field('تاریخ مصرف','date','date',`value="${today()}"`)+field('تاریخ مصرف بعدی (اختیاری)','next','date')+area('توضیحات مصرف','note'),'ثبت مصرف',f=>{const s=data.supplies.find(x=>x.id===f.get('supply'));if(s){p.uses.push({id:uid(),supplyId:s.id,date:f.get('date'),next:f.get('next'),note:f.get('note')});p.logs.push({kind:s.kind==='pesticide'?'سم‌پاشی: '+s.name:'کوددهی: '+s.name,date:f.get('date'),note:f.get('note')})}});
 if(a==='plant-note')open('یادداشت برای '+p.name,area('متن یادداشت','note')+field('تاریخ (اختیاری)','date','date'),'ذخیره',f=>data.tasks.push({id:uid(),kind:'note',title:'یادداشت: '+p.name,note:f.get('note'),plantId:p.id,plantName:p.name,date:f.get('date'),done:false}));
 if(a==='photo')open('افزودن عکس درخت',field('انتخاب عکس','photo','file','accept="image/*" required')+field('تاریخ عکس','date','date',`value="${today()}"`)+area('توضیحات این عکس','note'),'ذخیره در گالری',f=>readImage(f.get('photo'),image=>p.photos.push({data:image,date:f.get('date'),note:f.get('note')})));
 if(a==='issue')open('افزودن آفت یا مشکل',field('عنوان مشکل','title')+field('تاریخ','date','date',`value="${today()}"`)+area('شرح و اقدام انجام‌شده','note')+field('عکس (اختیاری)','photo','file','accept="image/*"'),'ثبت',f=>{const file=f.get('photo'),add=image=>p.issues.push({title:f.get('title'),date:f.get('date'),note:f.get('note'),image});if(file?.size)readImage(file,add);else add('')});
 if(a==='harvest')open('ثبت برداشت محصول',field('مقدار','amount','number','min="0" step="any"')+selectField('واحد','unit',[['کیلوگرم','کیلوگرم'],['گرم','گرم'],['عدد','عدد'],['سبد','سبد']])+field('تاریخ برداشت','date','date',`value="${today()}"`)+field('کیفیت (اختیاری)','quality')+area('توضیحات','note'),'ثبت برداشت',f=>{p.harvests.push({amount:f.get('amount'),unit:f.get('unit'),date:f.get('date'),quality:f.get('quality'),note:f.get('note')});p.logs.push({kind:'برداشت محصول',date:f.get('date'),note:f.get('amount')+' '+f.get('unit')})});
 if(a==='archive-plant'){const number=plantNumber(p);if(confirm('پرونده «'+p.name+(number?' شماره '+number:'')+'» در مکان «'+p.location+'» به بایگانی منتقل شود؟')){p.archived=true;data.archivedPlants.push(p);data.plants=data.plants.filter(x=>x.id!==p.id);selected=null}}
 if(a==='archive')open('گیاهان بایگانی‌شده',data.archivedPlants.length?data.archivedPlants.map(x=>`<div class="log-item archived-item"><span class="archived-thumb">${img(x)}</span><div><strong>${esc(x.name)}</strong><small>${esc(x.location)} · ${x.type==='tree'?'درخت باغی':'گیاه خانگی'}</small></div><button type="button" class="soft-button" data-unarchive="${x.id}">بازگردانی</button></div>`).join(''):'<p>بایگانی خالی است.</p>','بستن',()=>{});
 if(a==='backup'){try{await saveExportFile('ivi-farmer-backup.json','application/json',JSON.stringify(data,null,2));backupNotice=Capacitor.isNativePlatform()?'فایل پشتیبان شما در پوشه دانلودها ذخیره شد.':'دانلود پشتیبان آغاز شد؛ پوشه دانلودهای مرورگر را بررسی کنید.'}catch(error){backupNotice='ذخیره پشتیبان انجام نشد. دوباره تلاش کنید.';console.error(error)}}
 if(a==='restore')$('#restore-file').click();
 if(a==='notify-test'){try{if(Capacitor.isNativePlatform()){await LocalNotifications.requestPermissions();alert('مجوز اعلان‌ها بررسی شد.')}else if('Notification'in window){const p=await Notification.requestPermission();alert(p==='granted'?'مجوز اعلان فعال شد.':'مجوز اعلان داده نشد.')}else alert('این دستگاه از اعلان پشتیبانی نمی‌کند.')}catch{alert('فعالسازی اعلان ممکن نشد.')} }
 if(a==='export-csv'){const rows=[['نام','نوع','مکان','سن'],...data.plants.map(x=>[x.name,x.type,x.location,x.age])];const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');try{await saveExportFile('ivi-farmer-plants.csv','text/csv;charset=utf-8',csv);csvNotice=Capacitor.isNativePlatform()?'فایل فهرست گیاهان در پوشه دانلودها ذخیره شد.':'دانلود خروجی آغاز شد؛ پوشه دانلودهای مرورگر را بررسی کنید.'}catch(error){csvNotice='ذخیره خروجی انجام نشد. دوباره تلاش کنید.';console.error(error)}}
 save();render();
rescheduleReminders();
}
window.addEventListener('popstate',()=>{if(photoViewer!==null){photoViewer=null}else if(modal){modal=null}else if(panel){panel=null}else if(selected){selected=null}else{section='plants';selected=null}render();history.pushState({ivi:true},'',location.pathname+'#app')});
history.replaceState({ivi:true},'',location.pathname+'#app');history.pushState({ivi:true},'',location.pathname+'#app');
function readImage(file,cb){if(!file)return; if(file.size>5000000){alert('حجم تصویر باید کمتر از ۵ مگابایت باشد.');return}const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(im.width,im.height));c.width=im.width*scale;c.height=im.height*scale;c.getContext('2d').drawImage(im,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',.82));save();render()};im.src=r.result};r.readAsDataURL(file)}
document.addEventListener('click',e=>{const u=e.target.closest('[data-unarchive]');if(u){const p=data.archivedPlants.find(x=>x.id===u.dataset.unarchive);if(p){p.archived=false;data.plants.push(p);data.archivedPlants=data.archivedPlants.filter(x=>x.id!==p.id);save();render()}}});
document.addEventListener('click',e=>{if(e.target.matches('[data-close]')){if(e.target.classList.contains('modal-backdrop')||e.target.classList.contains('close-button')){modal=null;render()}}});
document.addEventListener('change',e=>{if(e.target.id==='restore-file'&&e.target.files[0]){const r=new FileReader();r.onload=()=>{try{data={...base,...JSON.parse(r.result)};save();render();alert('بازیابی انجام شد.')}catch{alert('فایل پشتیبان معتبر نیست.')}};r.readAsText(e.target.files[0])}});
render();
