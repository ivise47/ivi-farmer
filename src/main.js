import './style.css';

const KEY = 'ivi-farmer-data-v1';
const defaultData = { plants: [], supplies: [], tasks: [], locations: ['خانه', 'باغ'], theme: 'light' };
let data = loadData();
let section = 'plants';
let selectedPlant = null;
let modal = null;

function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return structuredClone(defaultData); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function dateLabel(value) {
  if (!value) return 'بدون تاریخ';
  try { return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value + 'T12:00:00')); }
  catch { return value; }
}
const nav = [
  ['plants', 'گیاهان و درختان', '🌿'],
  ['supplies', 'کودها و سموم', '🧴'],
  ['tasks', 'یادداشت‌ها و کارها', '📝'],
  ['settings', 'تنظیمات', '⚙️']
];

function render() {
  document.documentElement.dataset.theme = data.theme;
  const app = document.querySelector('#app');
  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand"><div class="brand-mark">ivi</div><div><strong>IVI Farmer</strong><small>همراه سبز خانه و باغ تو</small></div></div>
        <button class="icon-button" data-action="theme" aria-label="تغییر پوسته">${data.theme === 'light' ? '☾' : '☀'}</button>
      </header>
      <main class="content">
        ${section === 'plants' ? renderPlants() : section === 'supplies' ? renderSupplies() : section === 'tasks' ? renderTasks() : renderSettings()}
      </main>
      <nav class="bottom-nav">${nav.map(([id,label,icon]) => `<button class="nav-item ${section === id ? 'active' : ''}" data-section="${id}"><span class="nav-icon">${icon}</span><span>${label}</span></button>`).join('')}</nav>
      <footer class="app-footer">ivi developed by Mahdi Rahimi</footer>
      ${modal ? renderModal() : ''}
    </div>`;
  bind();
}

function pageHeading(kicker, title, action = '') {
  return `<div class="page-heading"><div><span class="eyebrow">${kicker}</span><h1>${title}</h1></div>${action}</div>`;
}
function renderPlants() {
  if (selectedPlant) return renderPlantDetail();
  const loc = data.currentLocation || 'همه مکان‌ها';
  const filtered = data.plants.filter(p => loc === 'همه مکان‌ها' || p.location === loc);
  return `
    ${pageHeading('فضای سبز تو', 'گیاهان و درختان', '<button class="primary-button" data-action="add-plant">＋ افزودن</button>')}
    <div class="location-row"><label for="location-filter">مکان</label><select id="location-filter">${['همه مکان‌ها', ...data.locations].map(x => `<option ${x === loc ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><button class="soft-button" data-action="add-location">＋ مکان</button></div>
    <div class="mini-stats"><div><strong>${filtered.length}</strong><span>گیاه و درخت</span></div><div><strong>${filtered.filter(p => p.type === 'tree').length}</strong><span>درخت باغی</span></div><div><strong>${filtered.filter(p => p.type === 'plant').length}</strong><span>گیاه خانگی</span></div></div>
    ${filtered.length ? `<div class="card-grid">${filtered.map(p => `<button class="plant-card" data-plant="${p.id}"><div class="plant-art">${p.image ? `<img src="${p.image}" alt="">` : (p.type === 'tree' ? '🌳' : '🪴')}</div><strong>${esc(p.name)}</strong><span>${esc(p.location || '')}</span></button>`).join('')}</div>` : emptyState('🪴','هنوز چیزی ثبت نکرده‌ای','اولین گیاه یا درختت را اضافه کن و اطلاعات مراقبتش را نگه دار.','add-plant','افزودن گیاه یا درخت')}
    `;
}
function renderPlantDetail() {
  const p = data.plants.find(x => x.id === selectedPlant);
  if (!p) { selectedPlant = null; return renderPlants(); }
  const logs = p.logs || [];
  return `
    <button class="back-button" data-action="back">← بازگشت به فهرست</button>
    <div class="detail-hero"><div class="detail-plant-art">${p.image ? `<img src="${p.image}" alt="">` : (p.type === 'tree' ? '🌳' : '🪴')}</div><div><span class="eyebrow">${p.type === 'tree' ? 'درخت باغی' : 'گیاه خانگی'}</span><h1>${esc(p.name)}</h1><p>${esc(p.location)} · ${p.age ? esc(p.age) + ' ساله' : 'سن ثبت نشده'}</p></div></div>
    <div class="detail-grid">
      <button class="detail-tile" data-action="watering">💧<strong>آبیاری</strong><small>${p.watering?.active ? 'هر ' + p.watering.days + ' روز' : 'تنظیم نشده'}</small></button>
      <button class="detail-tile" data-action="log">＋<strong>ثبت فعالیت</strong><small>آبیاری، کوددهی و…</small></button>
      <button class="detail-tile" data-action="plant-note">📝<strong>یادداشت</strong><small>یادداشت مرتبط</small></button>
      <button class="detail-tile" data-action="plant-photo">📷<strong>عکس گیاه</strong><small>ثبت تصویر</small></button>
    </div>
    ${p.description ? `<div class="info-card"><span class="eyebrow">توضیحات</span><p>${esc(p.description)}</p></div>` : ''}
    <div class="section-subhead"><h2>تاریخچه فعالیت‌ها</h2></div>
    ${logs.length ? `<div class="log-list">${logs.slice().reverse().map(l => `<div class="log-item"><span>${esc(l.kind)}</span><div><strong>${esc(l.note || 'بدون توضیح')}</strong><small>${dateLabel(l.date)}</small></div></div>`).join('')}</div>` : '<div class="quiet-empty">هنوز فعالیتی ثبت نشده است.</div>'}
    <button class="danger-button" data-action="archive-plant">بایگانی این گیاه</button>
    `;
}
function emptyState(icon,title,desc,action,label) {
  return `<div class="empty-card"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${desc}</p><button class="primary-button" data-action="${action}">${label}<span>＋</span></button></div>`;
}
function renderSupplies() {
  return `
    ${pageHeading('کتابخانه مراقبت', 'کودها و سموم', '<button class="primary-button" data-action="add-supply">＋ افزودن</button>')}
    <div class="filter-pills"><button class="pill active" data-filter="all">همه</button><button class="pill" data-filter="fertilizer">کود و مکمل</button><button class="pill" data-filter="pesticide">سموم</button></div>
    ${data.supplies.length ? `<div class="card-grid" id="supply-grid">${data.supplies.map(s => `<article class="supply-card" data-kind="${s.kind}"><div class="supply-art">${s.kind === 'pesticide' ? '🧴' : '🌱'}</div><strong>${esc(s.name)}</strong><span>${s.kind === 'pesticide' ? 'سم' : 'کود و مکمل'}</span><p>${esc(s.description || '')}</p></article>`).join('')}</div>` : emptyState('🌱','فهرستت هنوز خالی است','کودها، مکمل‌ها و سمومی را که استفاده می‌کنی ثبت کن.','add-supply','افزودن مورد جدید')}
    `;
}
function renderTasks() {
  const pending = data.tasks.filter(t => !t.done);
  const done = data.tasks.filter(t => t.done);
  return `
    ${pageHeading('برنامه‌ریزی ساده', 'یادداشت‌ها و کارها', '<button class="primary-button" data-action="add-task">＋ ثبت مورد</button>')}
    <div class="task-summary"><span>در انتظار انجام</span><strong>${pending.length}</strong></div>
    <div class="section-subhead"><h2>امروز و آینده</h2></div>
    ${pending.length ? `<div class="task-list">${pending.map(t => taskCard(t)).join('')}</div>` : '<div class="quiet-empty">کاری برای انجام باقی نمانده است.</div>'}
    ${done.length ? `<div class="section-subhead"><h2>انجام‌شده‌ها</h2></div><div class="task-list">${done.map(t => taskCard(t)).join('')}</div>` : ''}
    `;
}
function taskCard(t) {
  return `<div class="task-card ${t.done ? 'is-done' : ''}"><button class="check-button" data-toggle-task="${t.id}">${t.done ? '✓' : ''}</button><div><strong>${esc(t.title)}</strong><small>${dateLabel(t.date)} ${t.plantName ? '· ' + esc(t.plantName) : ''}</small>${t.note ? `<p>${esc(t.note)}</p>` : ''}</div><button class="more-button" data-edit-task="${t.id}">•••</button></div>`;
}
function renderSettings() {
  return `
    ${pageHeading('شخصی‌سازی', 'تنظیمات')}
    <div class="settings-group"><h2>ظاهر برنامه</h2><div class="setting-row"><div><strong>پوسته برنامه</strong><small>روشن یا تاریک</small></div><select id="theme-select"><option value="light" ${data.theme === 'light' ? 'selected' : ''}>روشن</option><option value="dark" ${data.theme === 'dark' ? 'selected' : ''}>تاریک</option></select></div></div>
    <div class="settings-group"><h2>اطلاعات و پشتیبان</h2><button class="setting-button" data-action="backup">دانلود نسخه پشتیبان <span>↓</span></button><button class="setting-button" data-action="restore">بازیابی نسخه پشتیبان <span>↑</span></button><input id="restore-file" type="file" accept="application/json" hidden><button class="setting-button" data-action="archive">گیاهان بایگانی‌شده <span>›</span></button></div>
    <div class="about-card"><div class="brand-mark">ivi</div><strong>IVI Farmer</strong><span>نسخه ۱.۰.۰</span><small>توسعه‌دهنده: Mahdi Rahimi</small><p>اطلاعات تو روی همین دستگاه نگهداری می‌شود.</p></div>
    `;
}

function openModal(title, body, submitLabel, onSubmit) { modal = { title, body, submitLabel, onSubmit }; render(); }
function renderModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><form class="modal" id="modal-form"><div class="modal-head"><h2>${modal.title}</h2><button type="button" class="close-button" data-action="close-modal">×</button></div><div class="modal-body">${modal.body}</div><button class="primary-button modal-submit" type="submit">${modal.submitLabel}</button></form></div>`;
}
function field(label,name,type='text',extra='') { return `<label class="form-field"><span>${label}</span><input name="${name}" type="${type}" ${extra}></label>`; }
function selectField(label,name,options) { return `<label class="form-field"><span>${label}</span><select name="${name}">${options.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>`; }

function bind() {
  document.querySelectorAll('[data-section]').forEach(b => b.onclick = () => { section = b.dataset.section; selectedPlant = null; render(); });
  document.querySelectorAll('[data-action]').forEach(b => b.onclick = e => { if (b.dataset.action === 'close-modal' && e.target !== b && !b.classList.contains('close-button')) return; handleAction(b.dataset.action); });
  document.querySelectorAll('[data-plant]').forEach(b => b.onclick = () => { selectedPlant = b.dataset.plant; render(); });
  document.querySelectorAll('[data-toggle-task]').forEach(b => b.onclick = () => { const t=data.tasks.find(x=>x.id===b.dataset.toggleTask); if(t){t.done=!t.done;save();render();} });
  document.querySelectorAll('[data-edit-task]').forEach(b => b.onclick = () => { const t=data.tasks.find(x=>x.id===b.dataset.editTask); if(t) openModal('جزئیات کار', field('عنوان','title')+field('تاریخ','date','date')+'<label class="form-field"><span>توضیحات</span><textarea name="note"></textarea></label>', 'ذخیره', f=>{t.title=f.get('title')||t.title;t.date=f.get('date');t.note=f.get('note');save();} ); });
  const loc = document.querySelector('#location-filter'); if(loc) loc.onchange=()=>{data.currentLocation=loc.value;render();};
  const theme = document.querySelector('#theme-select'); if(theme) theme.onchange=()=>{data.theme=theme.value;save();render();};
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('#supply-grid [data-kind]').forEach(x=>x.hidden=b.dataset.filter!=='all'&&x.dataset.kind!==b.dataset.filter);});
  const form=document.querySelector('#modal-form'); if(form) form.onsubmit=e=>{e.preventDefault(); const fd=new FormData(form); const action=modal.onSubmit; modal=null; action(fd); save(); render();};
}
function handleAction(action) {
  if (action === 'theme') { data.theme=data.theme==='light'?'dark':'light';save();render(); }
  if (action === 'back') { selectedPlant=null;render(); }
  if (action === 'add-plant') openModal('افزودن گیاه یا درخت', field('نام گیاه یا درخت','name')+selectField('نوع','type',[['plant','گیاه خانگی'],['tree','درخت باغی']])+selectField('مکان','location',data.locations.map(x=>[x,x]))+field('سن (سال)','age','number','min="0"')+field('تاریخ کاشت یا خرید (اختیاری)','date','date')+'<label class="form-field"><span>توضیحات</span><textarea name="description"></textarea></label>', 'ثبت پرونده', f=>{if(!f.get('name'))return;data.plants.push({id:uid(),name:f.get('name'),type:f.get('type'),location:f.get('location'),age:f.get('age'),date:f.get('date'),description:f.get('description'),logs:[]});});
  if (action === 'add-location') openModal('افزودن مکان',field('نام مکان','name'), 'افزودن',f=>{const n=f.get('name')?.trim();if(n&&!data.locations.includes(n))data.locations.push(n);});
  if (action === 'add-supply') openModal('افزودن کود یا سم',field('نام محصول','name')+selectField('دسته','kind',[['fertilizer','کود و مکمل'],['pesticide','سم']])+'<label class="form-field"><span>توضیحات</span><textarea name="description"></textarea></label>','ثبت مورد',f=>{if(f.get('name'))data.supplies.push({id:uid(),name:f.get('name'),kind:f.get('kind'),description:f.get('description')});});
  if (action === 'add-task') openModal('یادداشت یا کار جدید',field('عنوان','title')+field('تاریخ (اختیاری)','date','date')+'<label class="form-field"><span>توضیحات</span><textarea name="note"></textarea></label>'+selectField('اتصال به گیاه (اختیاری)','plant',[['','بدون اتصال'],...data.plants.map(p=>[p.id,p.name])]),'ثبت',f=>{if(f.get('title')){const p=data.plants.find(x=>x.id===f.get('plant'));data.tasks.push({id:uid(),title:f.get('title'),date:f.get('date'),note:f.get('note'),plantId:p?.id,plantName:p?.name,done:false});}});
  if (action === 'watering') { const p=data.plants.find(x=>x.id===selectedPlant);openModal('برنامه آبیاری',field('هر چند روز یک‌بار؟','days','number','min="1" value="'+(p.watering?.days||3)+'"')+field('ساعت یادآوری','time','time','value="'+(p.watering?.time||'08:00')+'"')+selectField('شروع از','start',[['today','امروز'],['yesterday','دیروز'],['tomorrow','فردا']]),'ذخیره برنامه',f=>{p.watering={active:true,days:Number(f.get('days')),time:f.get('time'),start:f.get('start')};}); }
  if (action === 'log') { const p=data.plants.find(x=>x.id===selectedPlant);openModal('ثبت فعالیت',selectField('نوع فعالیت','kind',[['آبیاری','آبیاری'],['کوددهی','کوددهی'],['سم‌پاشی','سم‌پاشی'],['هرس','هرس'],['تعویض خاک','تعویض خاک'],['برداشت','برداشت'],['سایر','سایر']])+field('تاریخ','date','date','value="'+new Date().toISOString().slice(0,10)+'"')+'<label class="form-field"><span>توضیحات</span><textarea name="note"></textarea></label>','ثبت فعالیت',f=>{p.logs=p.logs||[];p.logs.push({kind:f.get('kind'),date:f.get('date'),note:f.get('note')});}); }
  if (action === 'plant-note') { const p=data.plants.find(x=>x.id===selectedPlant);openModal('یادداشت برای '+p.name,'<label class="form-field"><span>متن یادداشت</span><textarea name="note" required></textarea></label>','ذخیره',f=>data.tasks.push({id:uid(),title:'یادداشت: '+p.name,note:f.get('note'),plantId:p.id,plantName:p.name,date:'',done:true})); }
  if (action === 'plant-photo') { const p=data.plants.find(x=>x.id===selectedPlant);openModal('افزودن تصویر','<label class="form-field"><span>انتخاب تصویر</span><input name="photo" type="file" accept="image/*" required></label>','ذخیره تصویر',f=>{const file=f.get('photo');if(file&&file.size<1200000){const reader=new FileReader();reader.onload=()=>{p.image=reader.result;save();render();};reader.readAsDataURL(file);}else alert('لطفاً تصویری کمتر از ۱.۲ مگابایت انتخاب کن.');}); }
  if (action === 'archive-plant') { const p=data.plants.find(x=>x.id===selectedPlant);p.archived=true;data.plants=data.plants.filter(x=>!x.archived);data.archivedPlants=data.archivedPlants||[];data.archivedPlants.push(p);selectedPlant=null;save();render(); }
  if (action === 'backup') { const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ivi-farmer-backup.json';a.click();URL.revokeObjectURL(a.href); }
  if (action === 'restore') document.querySelector('#restore-file').click();
  if (action === 'archive') { const list=data.archivedPlants||[];openModal('گیاهان بایگانی‌شده',list.length?list.map(p=>'<p>'+esc(p.name)+' · '+esc(p.location)+'</p>').join(''):'<p>موردی در بایگانی نیست.</p>','بستن',()=>{}); }
}
document.addEventListener('change', e => {
  if(e.target.id==='restore-file'&&e.target.files[0]){const reader=new FileReader();reader.onload=()=>{try{data={...defaultData,...JSON.parse(reader.result)};save();render();alert('بازیابی با موفقیت انجام شد.');}catch{alert('فایل پشتیبان معتبر نیست.');}};reader.readAsText(e.target.files[0]);}
});
render();
