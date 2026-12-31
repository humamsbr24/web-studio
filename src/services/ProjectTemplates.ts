import type { Language } from '../types/studio';

export interface ProjectTemplate {
  id: 'starter' | 'rtl-landing' | 'mini-pwa' | 'todo-app';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  files: () => Record<string, string>;
}

export function getStarterProjectFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Web Studio App</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="card">
    <h1>مرحباً بك في Web Studio</h1>
    <p>مشروع ويب محلي جاهز للتشغيل والتطوير.</p>
    <button id="btn">اضغط للتجربة</button>
    <div id="out"></div>
  </main>
  <script type="module" src="script.js"></script>
</body>
</html>
`,
    'style.css': `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, -apple-system, sans-serif;
  background: #0B0F14;
  color: #F4F6FB;
}
.card {
  background: #151B24;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 16px;
  padding: 2rem;
  text-align: center;
  max-width: 420px;
}
button {
  margin-top: 1rem;
  padding: 0.75rem 1.5rem;
  border: 0;
  border-radius: 10px;
  background: #14B8A6;
  color: #062825;
  font-weight: 700;
  cursor: pointer;
}
`,
    'script.js': `let count = 0;
const btn = document.getElementById('btn');
const out = document.getElementById('out');

btn?.addEventListener('click', () => {
  count++;
  out.textContent = \`عدد النقرات: \${count}\`;
  console.log('Button clicked:', count);
});
`
  };
}

function getRtlLandingFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>صفحة هبوط عربية</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <header class="nav">
    <strong>مشروعي</strong>
    <a href="#features">المميزات</a>
  </header>
  <section class="hero">
    <h1>أطلق فكرتك الرقمية بسرعة واحترافية</h1>
    <p>تصميم عربي متجاوب وخفيف يعمل بسلاسة على الجوال والكمبيوتر.</p>
    <button id="cta">ابدأ الآن</button>
  </section>
  <section id="features" class="grid">
    <article class="card"><h3>سريع وخفيف</h3><p>بدون اعتماديات ثقيلة.</p></article>
    <article class="card"><h3>متجاوب RTL</h3><p>مهيأ بالكامل للعربية.</p></article>
    <article class="card"><h3>جاهز للتخصيص</h3><p>عدّل الألوان والنصوص بحرية.</p></article>
  </section>
  <script src="app.js"></script>
</body>
</html>
`,
    'style.css': `*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0B0F14;color:#F1F5F9;line-height:1.6}
.nav{display:flex;justify-content:space-between;align-items:center;padding:16px 24px;border-bottom:1px solid rgba(255,255,255,.08)}
.nav a{color:#14B8A6;text-decoration:none;font-weight:600}
.hero{padding:64px 20px;text-align:center;max-width:720px;margin:0 auto}
.hero h1{font-size:2rem;margin:0 0 12px}
.hero p{color:#94A3B8;margin:0 0 24px}
button{padding:12px 24px;border:0;border-radius:10px;background:#14B8A6;color:#042f2e;font-weight:700;cursor:pointer}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;padding:0 20px 48px;max-width:960px;margin:0 auto}
.card{background:#151B24;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:20px}
`,
    'app.js': `document.getElementById('cta')?.addEventListener('click', () => {
  console.log('CTA clicked!');
  alert('تم النقر على زر البداية!');
});
`
  };
}

function getMiniPwaFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0B0F14" />
  <link rel="manifest" href="manifest.webmanifest" />
  <title>Mini PWA</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="box">
    <h1>تطبيق PWA مصغّر</h1>
    <p id="status">الحالة: متصل</p>
    <input id="note" placeholder="اكتب ملاحظة تُحفظ محلياً..." />
    <button id="save">حفظ</button>
    <p id="saved"></p>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
    'manifest.webmanifest': JSON.stringify(
      {
        name: 'Mini PWA App',
        short_name: 'MiniPWA',
        start_url: './',
        display: 'standalone',
        background_color: '#0B0F14',
        theme_color: '#0B0F14'
      },
      null,
      2
    ),
    'style.css': `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0B0F14;color:#F1F5F9;font-family:system-ui,sans-serif;padding:16px}
.box{width:100%;max-width:420px;background:#151B24;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:12px}
input{padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#0B0F14;color:#F1F5F9}
button{padding:10px 14px;border:0;border-radius:10px;background:#14B8A6;color:#042f2e;font-weight:700;cursor:pointer}
`,
    'app.js': `const statusEl = document.getElementById('status');
const noteEl = document.getElementById('note');
const savedEl = document.getElementById('saved');
const updateNet = () => {
  statusEl.textContent = navigator.onLine ? 'الحالة: متصل' : 'الحالة: دون اتصال';
};
window.addEventListener('online', updateNet);
window.addEventListener('offline', updateNet);
updateNet();
noteEl.value = localStorage.getItem('miniNote') || '';
savedEl.textContent = noteEl.value ? 'آخر حفظ: ' + noteEl.value : '';
document.getElementById('save')?.addEventListener('click', () => {
  localStorage.setItem('miniNote', noteEl.value);
  savedEl.textContent = 'تم الحفظ محلياً: ' + noteEl.value;
  console.log('Saved note:', noteEl.value);
});
`
  };
}

function getTodoAppFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>مدير المهام</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="wrap">
    <h1>قائمة المهام</h1>
    <form id="form">
      <input id="task" placeholder="أضف مهمة جديدة..." />
      <button type="submit">إضافة</button>
    </form>
    <ul id="list"></ul>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
    'style.css': `*{box-sizing:border-box}
body{margin:0;padding:24px;background:#0B0F14;color:#F1F5F9;font-family:system-ui,sans-serif}
.wrap{max-width:480px;margin:0 auto;background:#151B24;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:20px}
form{display:flex;gap:8px;margin-bottom:16px}
input{flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:#0B0F14;color:#F1F5F9}
button{padding:10px 16px;border:0;border-radius:10px;background:#14B8A6;color:#042f2e;font-weight:700;cursor:pointer}
ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
li{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-radius:10px;background:#10161E}
li.done span{text-decoration:line-through;color:#94A3B8}
li button{background:rgba(239,68,68,.15);color:#EF4444;padding:4px 10px}
`,
    'app.js': `let items = JSON.parse(localStorage.getItem('ws_todos') || '[]');
const list = document.getElementById('list');
const form = document.getElementById('form');
const input = document.getElementById('task');
function render(){
  localStorage.setItem('ws_todos', JSON.stringify(items));
  list.innerHTML = '';
  items.forEach((it, idx) => {
    const li = document.createElement('li');
    if (it.done) li.className = 'done';
    const span = document.createElement('span');
    span.textContent = it.text;
    span.style.cursor = 'pointer';
    span.onclick = () => { items[idx].done = !items[idx].done; render(); };
    const del = document.createElement('button');
    del.textContent = 'حذف';
    del.onclick = () => { items.splice(idx, 1); render(); };
    li.append(span, del);
    list.appendChild(li);
  });
}
form.onsubmit = (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  items.push({ text, done: false });
  input.value = '';
  render();
};
render();
`
  };
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'starter',
    titleAr: 'مشروع ويب أساسي',
    titleEn: 'Starter Web App',
    descAr: 'HTML / CSS / JS جاهز للتجربة السريعة',
    descEn: 'Minimal HTML, CSS & JS starter',
    files: getStarterProjectFiles
  },
  {
    id: 'rtl-landing',
    titleAr: 'صفحة هبوط عربية RTL',
    titleEn: 'Arabic RTL Landing Page',
    descAr: 'تصميم عربي متجاوب مع قسم مميزات',
    descEn: 'Responsive RTL landing page layout',
    files: getRtlLandingFiles
  },
  {
    id: 'mini-pwa',
    titleAr: 'تطبيق PWA مصغّر',
    titleEn: 'Mini PWA App',
    descAr: 'يدعم manifest وحفظ الملاحظات محلياً وحالة الشبكة',
    descEn: 'Includes manifest, offline status & local notes',
    files: getMiniPwaFiles
  },
  {
    id: 'todo-app',
    titleAr: 'تطبيق إدارة مهام',
    titleEn: 'Task Manager App',
    descAr: 'قائمة مهام تفاعلية محفوظة في localStorage',
    descEn: 'Interactive to-do list persisted locally',
    files: getTodoAppFiles
  }
];

export function getTemplateTitle(template: ProjectTemplate, lang: Language): string {
  return lang === 'ar' ? template.titleAr : template.titleEn;
}
