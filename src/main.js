import './style.css';

const sections = [
  { id: 'plants', label: 'گیاهان و درختان', icon: '🌿' },
  { id: 'supplies', label: 'کودها و سموم', icon: '🧴' },
  { id: 'tasks', label: 'یادداشت‌ها و کارها', icon: '📝' },
  { id: 'settings', label: 'تنظیمات', icon: '⚙️' }
];

const state = {
  section: 'plants',
  theme: localStorage.getItem('ivi-theme') || 'light'
};

function render() {
  document.documentElement.dataset.theme = state.theme;
  const active = sections.find(item => item.id === state.section);
  document.querySelector('#app').innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand">
          <div class="brand-mark">ivi</div>
          <div><strong>IVI Farmer</strong><small>همراه سبز خانه و باغ تو</small></div>
        </div>
        <button class="icon-button" id="theme-toggle" aria-label="تغییر پوسته">${state.theme === 'light' ? '☾' : '☀'}</button>
      </header>
      <main class="content">
        <section class="welcome-card">
          <div class="welcome-copy">
            <span class="eyebrow">فضای سبز تو، با نظم بیشتر</span>
            <h1>سلام، به IVI Farmer خوش آمدی</h1>
            <p>گیاهان و درختانت را ساده‌تر مدیریت کن.</p>
          </div>
          <div class="welcome-leaf" aria-hidden="true">❧</div>
        </section>
        <div class="section-heading">
          <div><span class="eyebrow">فضای مدیریت</span><h2>${active.label}</h2></div>
        </div>
        <section id="section-content" class="section-content">
          ${renderSection()}
        </section>
      </main>
      <nav class="bottom-nav" aria-label="بخش‌های برنامه">
        ${sections.map(item => `
          <button class="nav-item ${state.section === item.id ? 'active' : ''}" data-section="${item.id}">
            <span class="nav-icon">${item.icon}</span><span>${item.label}</span>
          </button>`).join('')}
      </nav>
      <footer class="app-footer">ivi developed by Mahdi Rahimi</footer>
    </div>`;

  document.querySelectorAll('[data-section]').forEach(button => {
    button.addEventListener('click', () => {
      state.section = button.dataset.section;
      render();
    });
  });
  document.querySelector('#theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('ivi-theme', state.theme);
    render();
  });
}

function renderSection() {
  const emptyStates = {
    plants: { icon: '🪴', title: 'هنوز گیاهی ثبت نکرده‌ای', text: 'گیاهان خانگی یا درختان باغت را اضافه کن تا پرونده و برنامه مراقبتشان را داشته باشی.', action: 'افزودن گیاه یا درخت' },
    supplies: { icon: '🌱', title: 'فهرست کودها و سموم خالی است', text: 'مواردی را که استفاده می‌کنی اینجا ثبت کن تا بعداً به پرونده گیاهانت وصل شوند.', action: 'افزودن مورد جدید' },
    tasks: { icon: '📒', title: 'هنوز یادداشت یا کاری نداری', text: 'کارهای باغبانی و یادداشت‌های روزانه‌ات را اینجا نگه دار.', action: 'ثبت یادداشت یا کار' },
    settings: { icon: '⚙️', title: 'تنظیمات برنامه', text: 'مدیریت ظاهر، اعلان‌ها، پشتیبان‌گیری و اطلاعات برنامه.', action: 'تنظیمات بیشتر' }
  };
  const item = emptyStates[state.section];
  return `
    <div class="empty-card">
      <div class="empty-icon">${item.icon}</div>
      <h3>${item.title}</h3>
      <p>${item.text}</p>
      <button class="primary-button" id="section-action">${item.action}<span>＋</span></button>
    </div>`;
}

render();