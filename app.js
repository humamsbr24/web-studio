'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const T={
  ar:{
    projects:'المشاريع',allProjects:'كل المشاريع',recent:'آخر مساحة عمل',
    files:'الملفات',run:'تشغيل',runHtml:'تشغيل الصفحة',openEditor:'تحرير الكود',
    reload:'تحديث',code:'المحرر',console:'الطرفية',
    newProject:'مشروع جديد',import:'استيراد ZIP / HTML',importBtn:'استيراد ملف',
    theme:'المظهر',close:'إغلاق',clear:'مسح',noFile:'اختر ملفاً من زر الملفات بالمحرر',
    empty:'لا توجد مشاريع بعد',nFiles:'ملفات',nFile:'ملف',nProjects:'مشاريع',nProject:'مشروع',
    saved:'تم الحفظ',saving:'جارٍ الحفظ…',newFile:'اسم الملف (مثال: js/app.js)',
    newFolder:'اسم المجلد',rename:'الاسم الجديد',confirm:'هل تريد الحذف؟',dupe:'موجود مسبقاً',
    noHtml:'لا يوجد ملف HTML للتشغيل',projName:'اسم المشروع',imported:'تم الاستيراد',
    badZip:'ملف غير صالح',binary:'ملف ثنائي — غير قابل للتحرير',lang:'اللغة',langVal:'العربية',
    openFirst:'افتح مشروعاً أولاً',save:'حفظ وتنزيل',dlFile:'تنزيل الملف الحالي',
    dlZip:'تنزيل المشروع (ZIP)',tapDl:'اضغط للتنزيل:',copy:'نسخ الكود',copied:'تم النسخ',
    settings:'الإعدادات',renameL:'إعادة تسمية',del:'حذف',exp:'تصدير ZIP',
    saveFiles:'حفظ في الملفات',ok:'حسناً',cancel:'إلغاء',edge:'ملء الشاشة الكامل',
    on:'مفعّل',off:'متوقف',dark:'داكن',light:'فاتح',fontUp:'تكبير الخط',
    fontDown:'تصغير الخط',errs:'أخطاء برمجية',downloaded:'تم تنزيل',
    mdPreview:'معاينة Markdown',mdExport:'تصدير المستند',exPdf:'PDF — طباعة / حفظ',exHtml:'صفحة HTML مستقلة',exDocx:'مستند Word (.docx)',exMd:'ملف Markdown (.md)',pdfHint:'من شاشة الطباعة: كبّر المعاينة بإصبعين ثم شارك ← حفظ في الملفات',noMd:'لا يوجد ملف Markdown'
  },
  en:{
    projects:'Projects',allProjects:'All Projects',recent:'Recent Workspace',
    files:'Files',run:'Run',runHtml:'Run HTML',openEditor:'Open Editor',
    reload:'Reload',code:'Editor',console:'Console',
    newProject:'New Project',import:'Import ZIP / HTML',importBtn:'Import File',
    theme:'Appearance',close:'Close',clear:'Clear',noFile:'Open a file from the Files drawer',
    empty:'No projects yet',nFiles:'files',nFile:'file',nProjects:'projects',nProject:'project',
    saved:'Saved',saving:'Saving…',newFile:'File name (e.g. js/app.js)',
    newFolder:'Folder name',rename:'New name',confirm:'Delete this item?',dupe:'Already exists',
    noHtml:'No HTML file to run',projName:'Project name',imported:'Imported',
    badZip:'Invalid file',binary:'Binary file — cannot be edited',lang:'Language',langVal:'English',
    openFirst:'Open a project first',save:'Save & Export',dlFile:'Download current file',
    dlZip:'Download project (ZIP)',tapDl:'Tap to download:',copy:'Copy code',copied:'Copied',
    settings:'Settings',renameL:'Rename',del:'Delete',exp:'Export ZIP',
    saveFiles:'Save to Files',ok:'OK',cancel:'Cancel',edge:'Edge-to-edge preview',
    on:'On',off:'Off',dark:'Dark',light:'Light',fontUp:'Larger font',
    fontDown:'Smaller font',errs:'errors',downloaded:'Downloaded',
    mdPreview:'Preview Markdown',mdExport:'Export document',exPdf:'PDF — Print / Save',exHtml:'Standalone HTML page',exDocx:'Word document (.docx)',exMd:'Markdown file (.md)',pdfHint:'In the print sheet: pinch-out the preview, then Share → Save to Files',noMd:'No Markdown file'
  }
};

const S={lang:localStorage.wsLang||'ar',theme:localStorage.wsTheme||'dark',projects:[],cur:null,open:[],active:null,view:'projects',entry:null,dirty:false};
const t=k=>T[S.lang][k]||k;
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escA=s=>esc(s).replace(/"/g,'&quot;');
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
let toastT;
const toast=m=>{const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2100)};

/* ---------- Hierarchical Duotone SF-Style SVG Icons ---------- */
const IC={
  studio:'<path d="M8.5 8 4 12l4.5 4M15.5 8 20 12l-4.5 4M13 6l-2 12"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  play:'<path fill="currentColor" stroke="none" d="M7.5 5.25a1 1 0 0 1 1.52-.85l10.25 6.75a1 1 0 0 1 0 1.7L9.02 19.6a1 1 0 0 1-1.52-.85V5.25Z"/>',
  folder:'<path fill="currentColor" fill-opacity=".16" stroke="none" d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"/><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"/>',
  folderPlus:'<path fill="currentColor" fill-opacity=".14" stroke="none" d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"/><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"/><path d="M12 11v5M9.5 13.5h5"/>',
  file:'<path fill="currentColor" fill-opacity=".12" stroke="none" d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M13.5 3.5V8H18"/>',
  filePlus:'<path fill="currentColor" fill-opacity=".12" stroke="none" d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M13.5 3.5V8H18M12 11.5v5M9.5 14h5"/>',
  fileHtml:'<path fill="currentColor" fill-opacity=".15" stroke="none" d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M13.5 3.5V8H18M9.5 12.5 7.5 14.5l2 2M14.5 12.5l2 2-2 2"/>',
  trash:'<path d="M4.5 7h15M9.5 7V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M6.5 7l.9 12.5a1.5 1.5 0 0 0 1.5 1.5h6.2a1.5 1.5 0 0 0 1.5-1.5L17.5 7"/>',
  edit:'<path fill="currentColor" fill-opacity=".14" stroke="none" d="M4 20h4.2L19.1 9.1a1.5 1.5 0 0 0 0-2.1l-2.1-2.1a1.5 1.5 0 0 0-2.1 0L4 15.8V20Z"/><path d="M4 20h4.2L19.1 9.1a1.5 1.5 0 0 0 0-2.1l-2.1-2.1a1.5 1.5 0 0 0-2.1 0L4 15.8V20Z"/><path d="m13.5 6.5 4 4"/>',
  download:'<path d="M12 4v11.5M7.5 11.5 12 16l4.5-4.5M4.5 19.5h15"/>',
  upload:'<path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4.5 19.5h15"/>',
  grid:'<rect fill="currentColor" fill-opacity=".16" stroke="none" x="3.5" y="3.5" width="7" height="7" rx="2"/><rect fill="currentColor" fill-opacity=".16" stroke="none" x="13.5" y="13.5" width="7" height="7" rx="2"/><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  code:'<path d="m8 8-4.5 4L8 16M16 8l4.5 4-4.5 4M13.5 5l-3 14"/>',
  term:'<rect fill="currentColor" fill-opacity=".15" stroke="none" x="3.5" y="4.5" width="17" height="15" rx="3"/><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 14.5h4"/>',
  gear:'<circle fill="currentColor" fill-opacity=".16" stroke="none" cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  undo:'<path d="M9 6 4 11l5 5"/><path d="M4 11h10.5a4.5 4.5 0 0 1 0 9H12"/>',
  redo:'<path d="m15 6 5 5-5 5"/><path d="M20 11H9.5a4.5 4.5 0 0 0 0 9H12"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5"/><path d="M20 4v4.5h-4.5"/>',
  dots:'<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  moon:'<path fill="currentColor" fill-opacity=".16" stroke="none" d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
  expand:'<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
  type:'<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  sliders:'<path d="M4 7h16M4 17h16M8 4.5v5M16 14.5v5"/>',
  send:'<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  doc:'<path d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M13.5 3.5V8H18M8.5 12.5h7M8.5 16h5"/>',
  fileMd:'<path fill="currentColor" fill-opacity=".15" stroke="none" d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M6.5 3.5h7.2L18 7.8v12.7a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6.5 3.5Z"/><path d="M13.5 3.5V8H18M8 17v-4l1.75 2 1.75-2v4M15 13v4m-1.3-1.3L15 17l1.3-1.3"/>'
};
const svg=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||''}</svg>`;
const icons=()=>$$('[data-ic]').forEach(e=>{e.innerHTML=svg(e.dataset.ic)});

/* ---------- Sheets & Dialogs ---------- */
function sheet(title,items,extra){
  const p=$('#panel');
  p.innerHTML='<i class="grab"></i>'+(title?`<h3>${esc(title)}</h3>`:'');
  const g=document.createElement('div');
  g.className='grp';
  items.forEach(i=>{
    const b=document.createElement('button');
    if(i.danger)b.className='dng';
    b.innerHTML=(i.ic?`<span class="si">${svg(i.ic)}</span>`:'')+`<span class="sl">${esc(i.l)}</span>`+(i.v!=null?`<em>${esc(i.v)}</em>`:'');
    b.onclick=()=>{if(!i.keep)$('#sheet').hidden=true;i.f&&i.f()};
    g.append(b);
  });
  if(items.length)p.append(g);
  if(extra)p.append(extra);
  const c=document.createElement('button');
  c.className='cancel';
  c.textContent=t('close');
  c.onclick=()=>$('#sheet').hidden=true;
  p.append(c);
  $('#sheet').hidden=false;
}
$('#sheet').onclick=e=>{if(e.target.id==='sheet')e.target.hidden=true};

function dialog({title,value,input,ok,danger}){
  return new Promise(res=>{
    const d=$('#dlg'),i=$('#dI'),o=$('#dOk'),n=$('#dNo');
    $('#dT').textContent=title;
    i.hidden=!input;
    i.value=value||'';
    o.textContent=ok||t('ok');
    n.textContent=t('cancel');
    o.className=danger?'danger':'pri';
    d.hidden=false;
    if(input)setTimeout(()=>{i.focus();i.select()},60);
    const done=v=>{d.hidden=true;o.onclick=n.onclick=i.onkeydown=null;res(v)};
    o.onclick=()=>done(input?i.value.trim():true);
    n.onclick=()=>done(null);
    i.onkeydown=e=>{if(e.key==='Enter')o.click()};
  });
}
const ask=(title,value)=>dialog({title,value,input:1}),sure=()=>dialog({title:t('confirm'),ok:t('del'),danger:1});

/* ---------- IndexedDB ---------- */
const idb=new Promise((ok,no)=>{
  const r=indexedDB.open('webstudio',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});
  r.onsuccess=()=>ok(r.result);
  r.onerror=()=>no(r.error);
});
const tx=async(m,f)=>{
  const d=await idb;
  return new Promise((ok,no)=>{
    const x=d.transaction('p',m),q=f(x.objectStore('p'));
    x.oncomplete=()=>ok(q&&q.result);
    x.onerror=()=>no(x.error);
  });
};
const dbAll=()=>tx('readonly',s=>s.getAll()),dbPut=p=>tx('readwrite',s=>s.put(p)),dbDel=id=>tx('readwrite',s=>s.delete(id));

/* ---------- Syntax Highlighting ---------- */
const LANG={
  js:{r:/(\/\/.*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(break|case|catch|class|const|continue|default|delete|do|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|of|return|super|switch|this|throw|try|typeof|var|void|while|async|await|yield|null|undefined|true|false)\b|\b(\d[\w.]*)\b|([A-Za-z_$][\w$]*)(?=\()/g,c:['c','s','k','n','f']},
  css:{r:/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(#[0-9a-fA-F]{3,8}\b|\b\d[\w.%]*)|(@[\w-]+)|([\w-]+)(?=\s*:)/g,c:['c','s','n','k','a']},
  html:{r:/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[\w-]+|\/?&gt;)|("[^"\n]*"|'[^'\n]*')|([\w:-]+)(?==)/g,c:['c','k','s','a']},
  md:{r:/(^[ \t]*(?:```|~~~).*$[\s\S]*?^[ \t]*(?:```|~~~)[ \t]*$|`[^`\n]+`)|(^#{1,6}[ \t].*$)|(\*\*[^*\n]+\*\*|__[^_\n]+__)|(\[[^\]\n]*\]\([^)\n]*\)|&lt;https?:[^\s&]*&gt;)|(^[ \t]*(?:[-*+]|\d+\.|&gt;)[ \t](?:\[[ xX]\][ \t])?)|(^[ \t]*(?:---+|\*\*\*+|___+)[ \t]*$|^[ \t]*\|.*$|&lt;!--[\s\S]*?--&gt;)/gm,c:['s','k','f','n','a','c']}
};
const LX={js:'js',mjs:'js',json:'js',css:'css',html:'html',htm:'html',svg:'html',xml:'html',md:'md',markdown:'md',mdown:'md',mkd:'md'};
const isMd=p=>/\.(md|markdown|mdown|mkd)$/i.test(p||'');
const ext=p=>(p.split('.').pop()||'').toLowerCase();
const HL_MAX=35000,RAW_MAX=150000;
const hl=(code,l)=>{
  const h=esc(code);
  if(code.length>HL_MAX)return h+'\n';
  const L=LANG[l];
  return (L?h.replace(L.r,(...m)=>{
    for(let i=0;i<L.c.length;i++)if(m[i+1]!==undefined)return`<i class="${L.c[i]}">${m[i+1]}</i>`;
    return m[0];
  }):h)+'\n';
};

/* ---------- Files / Mime ---------- */
const M={html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',ico:'image/x-icon',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',mp3:'audio/mpeg',mp4:'video/mp4',pdf:'application/pdf',zip:'application/zip',wasm:'application/wasm',txt:'text/plain',md:'text/markdown',markdown:'text/markdown'};
const mime=p=>M[ext(p)]||'application/octet-stream';
const TXT=/\.(html?|css|js|mjs|json|txt|md|svg|xml|csv|ts|jsx|tsx|map|ya?ml)$/i;
const b64e=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const b64d=d=>Uint8Array.from(atob(d.split(',')[1]),c=>c.charCodeAt(0));
const starter=()=>({
  'index.html':'<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>My Page</title>\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n<h1>Hello Web Studio</h1>\n<button id="b">Tap me</button>\n<script src="script.js"><\/script>\n</body>\n</html>\n',
  'style.css':'body{font-family:-apple-system,system-ui,sans-serif;text-align:center;padding:3rem 1.5rem;background:#07080c;color:#f4f6fb}\nbutton{padding:.75rem 1.5rem;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:1rem;font-weight:600}\n',
  'script.js':"let n=0;\ndocument.getElementById('b').onclick=()=>{\n  n++;\n  console.log('taps:',n);\n};\n"
});
const newP=name=>({id:uid(),name,files:starter(),updated:Date.now()});
const F=()=>S.cur.files;
const entryOf=p=>{const ks=Object.keys(p.files).filter(k=>typeof p.files[k]==='string');return p.files['index.html']!=null?'index.html':ks.find(k=>/\.html?$/i.test(k))||ks[0]||''};

/* ---------- Auto Save ---------- */
let saveT;
const saveNow=async force=>{if(!S.cur||(!S.dirty&&!force))return;clearTimeout(saveT);S.dirty=false;S.cur.updated=Date.now();await dbPut(S.cur);$('#st').textContent=t('saved')};
const sched=()=>{S.dirty=true;$('#st').textContent=t('saving');clearTimeout(saveT);saveT=setTimeout(()=>saveNow(),450)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow()});
addEventListener('pagehide',()=>saveNow());

/* ---------- Views & Navigation ---------- */
function killFrame(){
  if(frame){try{frame.srcdoc=''}catch(_){}frame.remove();frame=null}
  const w=$('#fwi');if(w&&w.firstChild)w.innerHTML='';
}
function go(v){
  S.view=v;
  $$('.v').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  document.body.classList.remove('dr');
  document.body.classList.toggle('pv',v==='preview');
  $$('nav [data-n]').forEach(b=>b.classList.toggle('on',b.dataset.n===(v==='projects'?'projects':v==='editor'?'code':'-')));
  $('#etitle').textContent=S.cur?S.cur.name:'Web Studio';
  if(v!=='preview'){closeCon();dockOpen(false);$('#errbar').classList.remove('on');killFrame()}
  themeBar();
  fit();
}
function needP(){if(!S.cur){toast(t('openFirst'));go('projects');return false}return true}
$('nav').onclick=e=>{
  const b=e.target.closest('[data-n]');if(!b)return;
  const n=b.dataset.n;
  if(n==='projects'){saveNow();renderProjects();go('projects')}
  else if(!needP())return;
  else if(n==='code')go('editor');
  else if(n==='run')run();
};
$('#scrim').onclick=()=>document.body.classList.remove('dr');
$('#bFiles').onclick=()=>{if(needP())document.body.classList.add('dr')};
$('#bDrClose').onclick=()=>document.body.classList.remove('dr');

/* ---------- Projects & Featured Workspace ---------- */
function renderProjects(){
  const l=[...S.projects].sort((a,b)=>b.updated-a.updated);
  $('#pcount').textContent=l.length?`${l.length} ${t(l.length===1?'nProject':'nProjects')}`:'';
  const hero=$('#pHero');
  if(l.length){
    const top=l[0],n=Object.keys(top.files).filter(k=>!k.endsWith('/.keep')).length,ent=entryOf(top),dt=new Date(top.updated).toLocaleDateString(S.lang,{day:'numeric',month:'short'});
    hero.innerHTML=`<div class="hero-card" data-id="${top.id}">
      <div class="hero-top">
        <div class="hero-info">
          <span class="hero-kicker">${esc(t('recent'))}</span>
          <h1 class="hero-title">${esc(top.name)}</h1>
          <div class="hero-meta">${ent?esc(ent)+' · ':''}${n} ${t(n===1?'nFile':'nFiles')} · ${dt}</div>
        </div>
        <div class="hero-icon">${svg('fileHtml')}</div>
      </div>
      <div class="hero-btns">
        <button class="hero-run" data-ha="run">${svg('play')}<span>${esc(t('runHtml'))}</span></button>
        <button class="hero-edit" data-ha="open">${svg('code')}<span>${esc(t('openEditor'))}</span></button>
      </div>
    </div>`;
  }else{
    hero.innerHTML='';
  }

  $('#plist').innerHTML=l.length?l.map(p=>{
    const n=Object.keys(p.files).filter(k=>!k.endsWith('/.keep')).length;
    const dt=new Date(p.updated).toLocaleDateString(S.lang,{day:'numeric',month:'short'});
    return `<div class="card" data-id="${p.id}">
      <div class="ico" data-a="open">${svg('fileHtml')}</div>
      <div class="m" data-a="open"><b>${esc(p.name)}</b><small>${n} ${t(n===1?'nFile':'nFiles')} · ${dt}</small></div>
      <div class="card-acts">
        <button class="ib rn" data-a="run" aria-label="${escA(t('run'))}">${svg('play')}</button>
        <button class="ib" data-a="more" aria-label="${escA(t('settings'))}">${svg('dots')}</button>
      </div>
    </div>`;
  }).join(''):`<div class="none"><div class="ne">${svg('folder')}</div><span>${t('empty')}</span></div>`;
}
$('#pHero').onclick=e=>{
  const c=e.target.closest('.hero-card');if(!c)return;
  const p=S.projects.find(x=>x.id===c.dataset.id);if(!p)return;
  const b=e.target.closest('[data-ha]');
  if(b&&b.dataset.ha==='run'){openProject(p);run()}
  else openProject(p);
};
$('#plist').onclick=e=>{
  const c=e.target.closest('.card');if(!c)return;
  const p=S.projects.find(x=>x.id===c.dataset.id),b=e.target.closest('[data-a]'),a=b?b.dataset.a:'open';
  if(a==='open')openProject(p);
  else if(a==='run'){openProject(p);run()}
  else if(a==='more')sheet(p.name,[
    {ic:'gear',l:'فحص المشروع',f:()=>studioInfo(p)},
    {ic:'download',l:t('exp'),f:()=>exportProj(p)},
    {ic:'edit',l:t('renameL'),f:async()=>{const n=await ask(t('projName'),p.name);if(n){p.name=n;await dbPut(p);renderProjects()}}},
    {ic:'trash',l:t('del'),danger:1,f:async()=>{if(!await sure())return;await dbDel(p.id);S.projects=S.projects.filter(x=>x!==p);if(S.cur===p)S.cur=null;renderProjects()}}
  ]);
};
$('#bNew').onclick=async()=>{
  const n=await ask(t('projName'),'Project '+(S.projects.length+1));
  if(!n)return;
  const p=newP(n);await dbPut(p);S.projects.push(p);openProject(p);
};
function openProject(p){
  S.cur=p;S.open=[];S.active=null;
  const first=entryOf(p);
  first?openFile(first):(tabs(),tree(),load(),go('editor'));
}

/* ---------- Code Editor ---------- */
const ta=$('#ta'),pre=$('#hl'),ln=$('#ln');
const countLines=s=>{let n=1,i=-1;while((i=s.indexOf('\n',i+1))!==-1)n++;return n};
const lineNums=n=>{let s='';for(let i=1;i<=n;i++)s+=(i>1?'\n':'')+i;return s};
let drawRaf=0;
function load(){
  cancelAnimationFrame(drawRaf);
  setKeys();
  const v=S.cur&&S.active&&F()[S.active],ed=$('.ed');
  if(v==null||v===false||typeof v==='object'){
    ta.value='';ta.disabled=true;pre.innerHTML='';ln.textContent='';ln.dataset.n='';
    ed.classList.remove('has','md','raw-ed');$('#empty').textContent=typeof v==='object'?t('binary'):t('noFile');
    return;
  }
  ta.disabled=false;ta.value=v;ed.classList.add('has');ed.classList.toggle('md',isMd(S.active));ta.setAttribute('wrap',isMd(S.active)?'soft':'off');draw();ta.scrollTop=ta.scrollLeft=0;sync();
}
const draw=()=>{
  const v=ta.value,ed=$('.ed'),raw=v.length>RAW_MAX;
  ed.classList.toggle('raw-ed',raw);
  if(raw){pre.textContent=''}
  else if(v.length>HL_MAX){pre.textContent=v+'\n'}
  else{pre.innerHTML=hl(v,LX[ext(S.active)])}
  const n=countLines(v);
  if(ln.dataset.n!=n){ln.dataset.n=n;ln.textContent=lineNums(n)}
};
const sync=()=>{if(!$('.ed').classList.contains('raw-ed')){pre.scrollTop=ta.scrollTop;pre.scrollLeft=ta.scrollLeft}ln.scrollTop=ta.scrollTop};
ta.addEventListener('scroll',sync,{passive:true});
ta.addEventListener('input',()=>{
  if(!S.active)return;
  F()[S.active]=ta.value;
  sched();
  if(ta.value.length>8000){
    cancelAnimationFrame(drawRaf);
    drawRaf=requestAnimationFrame(()=>{draw();sync()});
  }else{draw();sync()}
});
function ins(txt,back){
  ta.focus();
  if(!document.execCommand('insertText',false,txt)){
    ta.setRangeText(txt,ta.selectionStart,ta.selectionEnd,'end');
    ta.dispatchEvent(new Event('input'));
  }
  if(back)ta.selectionStart=ta.selectionEnd=ta.selectionEnd-back;
}
ta.addEventListener('keydown',e=>{
  if(e.key==='Tab'){e.preventDefault();ins('  ')}
  else if(e.key==='Enter'){
    e.preventDefault();
    const s=ta.selectionStart,ls=ta.value.lastIndexOf('\n',s-1)+1,ind=ta.value.slice(ls,s).match(/^\s*/)[0];
    if(isMd(S.active)&&s===ta.selectionEnd){
      const lm=ta.value.slice(ls,s).match(/^(\s*)([-*+]|\d+\.)\s(\[[ xX]\]\s)?(.*)$/);
      if(lm){
        if(!lm[4]){ta.setSelectionRange(ls,s);if(!document.execCommand('delete')){ta.setRangeText('',ls,s,'end');ta.dispatchEvent(new Event('input'))}return}
        const mk=/\d/.test(lm[2][0])?(parseInt(lm[2],10)+1)+'.':lm[2];
        ins('\n'+lm[1]+mk+' '+(lm[3]?'[ ] ':''));return;
      }
    }
    ins('\n'+ind+(ta.value[s-1]==='{'?'  ':''));
  }
});
const PAIR={'{':'{}','(':'()','[':'[]','"':'""',"'":"''"};
const KEYS_CODE=['Tab','<','>','/','=','"',"'",'{','}','(',')',';',':','.','#','$','!'];
const KEYS_MD=['Tab','#','**','*','`','```','-','1.','>','[]()','|','- [ ]','---','!'];
const MDK={'**':['****',2],'*':['**',1],'`':['``',1],'```':['```\n\n```',4],'-':['- ',0],'1.':['1. ',0],'>':['> ',0],'[]()':['[]()',3],'- [ ]':['- [ ] ',0],'---':['\n\n---\n\n',0]};
let keysMode='';
function setKeys(){
  const m=isMd(S.active)?'md':'code';
  if(m===keysMode)return;
  keysMode=m;
  $('#keys').innerHTML=(m==='md'?KEYS_MD:KEYS_CODE).map(k=>`<button type="button">${esc(k)}</button>`).join('');
}
setKeys();
$('#keys').addEventListener('pointerdown',e=>{
  const b=e.target.closest('button');if(!b||ta.disabled)return;
  e.preventDefault();const k=b.textContent;
  if(k==='Tab')ins('  ');else if(keysMode==='md'&&MDK[k])ins(MDK[k][0],MDK[k][1]);else if(PAIR[k])ins(PAIR[k],1);else ins(k);
});
function tabs(){
  $('#tabs').innerHTML=S.open.map(p=>{
    const x=ext(p).toUpperCase();
    return `<div class="tab${p===S.active?' on':''}" data-p="${escA(p)}">${x?`<span class="tab-ext">${esc(x)}</span>`:''}<span>${esc(p.split('/').pop())}</span><b data-x aria-label="Close">×</b></div>`;
  }).join('');
}
$('#tabs').onclick=e=>{
  const d=e.target.closest('.tab');if(!d)return;
  const p=d.dataset.p;
  if(e.target.matches('[data-x]')){
    S.open=S.open.filter(x=>x!==p);
    if(S.active===p)S.active=S.open[S.open.length-1]||null;
    tabs();tree();load();
  }else openFile(p);
};
function openFile(p){if(!S.open.includes(p))S.open.push(p);S.active=p;tabs();tree();load();go('editor')}

/* ---------- File Tree ---------- */
function tree(){
  const f=F(),ks=Object.keys(f),dirs=new Set();
  ks.forEach(k=>{const a=k.split('/');for(let i=1;i<a.length;i++)dirs.add(a.slice(0,i).join('/'))});
  const it=[...dirs].map(p=>({p,d:1})).concat(ks.filter(k=>!k.endsWith('/.keep')).map(p=>({p})));
  const key=x=>x.p.replace(/\//g,'\0');it.sort((a,b)=>key(a)<key(b)?-1:1);
  $('#tree').innerHTML=it.map(({p,d})=>{
    const a=p.split('/'),isHtml=!d&&/\.html?$/i.test(p),isM=!d&&isMd(p);
    return `<div class="ti${p===S.active?' on':''}" style="padding-inline-start:${12+(a.length-1)*16}px" data-p="${escA(p)}" data-d="${d?1:''}">
      <span class="tn">${svg(d?'folder':isHtml?'fileHtml':isM?'fileMd':'file')}${esc(a.pop())}</span>
      <span><button class="ib" data-a="ren" aria-label="Rename">${svg('edit')}</button><button class="ib" data-a="del" aria-label="Delete">${svg('trash')}</button></span>
    </div>`;
  }).join('');
}
$('#tree').onclick=e=>{
  const r=e.target.closest('.ti');if(!r)return;
  const p=r.dataset.p,d=!!r.dataset.d,a=e.target.closest('[data-a]');
  if(a)return a.dataset.a==='ren'?rename(p,d):remove(p,d);
  if(!d)openFile(p);
};
const hit=(k,p,d)=>d?k.startsWith(p+'/'):k===p;
async function rename(p,d){
  const n=((await ask(t('rename'),p))||'').replace(/^\/+|\/+$/g,'');
  if(!n||n===p)return;
  const f=F(),ks=Object.keys(f).filter(k=>hit(k,p,d)),nk=k=>n+k.slice(p.length);
  if(ks.some(k=>f[nk(k)]!=null))return toast(t('dupe'));
  ks.forEach(k=>{f[nk(k)]=f[k];delete f[k];S.open=S.open.map(x=>x===k?nk(k):x);if(S.active===k)S.active=nk(k)});
  tabs();tree();load();sched();
}
async function remove(p,d){
  if(!await sure())return;
  const f=F();
  Object.keys(f).filter(k=>hit(k,p,d)).forEach(k=>{delete f[k];S.open=S.open.filter(x=>x!==k);if(S.active===k)S.active=S.open[S.open.length-1]||null});
  tabs();tree();load();sched();
}
$('#bAF').onclick=async()=>{const p=((await ask(t('newFile'),''))||'').replace(/^\/+/,'');if(!p)return;if(F()[p]!=null)return toast(t('dupe'));F()[p]='';sched();openFile(p)};
$('#bAD').onclick=async()=>{const p=((await ask(t('newFolder'),''))||'').replace(/^\/+|\/+$/g,'');if(!p)return;F()[p+'/.keep']='';tree();sched()};
$('#bUp').onclick=()=>$('#fUp').click();
$('#fUp').onchange=async e=>{
  for(const f of e.target.files)F()[f.name]=TXT.test(f.name)?await f.text():{b:await new Promise(r=>{const x=new FileReader;x.onload=()=>r(x.result);x.readAsDataURL(f)})};
  e.target.value='';tree();sched();
};

/* ---------- Preview Runner ---------- */
const HOOK='<script>('+(()=>{
try{void window.localStorage}catch(_){
  const mk=()=>{const d=Object.create(null);return{getItem:k=>(k=String(k),k in d?d[k]:null),setItem:(k,v)=>{d[String(k)]=String(v)},removeItem:k=>{delete d[String(k)]},clear:()=>{for(const k in d)delete d[k]},key:i=>Object.keys(d)[i]??null,get length(){return Object.keys(d).length}}};
  try{Object.defineProperty(window,'localStorage',{value:mk(),configurable:true})}catch(_){}
  try{Object.defineProperty(window,'sessionStorage',{value:mk(),configurable:true})}catch(_){}
}
try{
  const hp=history.pushState,hr=history.replaceState;
  history.pushState=function(){try{return hp.apply(this,arguments)}catch(_){}};
  history.replaceState=function(){try{return hr.apply(this,arguments)}catch(_){}};
}catch(_){}
const _q=[];let _qt=0;
const fmt=x=>{
  if(typeof x==='string')return x.length>2000?x.slice(0,2000)+'…':x;
  if(x instanceof Error)return x.stack||String(x);
  try{const j=JSON.stringify(x);if(j!==undefined)return j.length>2000?j.slice(0,2000)+'…':j}catch(_){}
  return String(x);
};
const flush=()=>{_qt=0;if(!_q.length)return;const b=_q.splice(0,50);parent.postMessage({ws:2,b},'*');if(_q.length)_qt=setTimeout(flush,32)};
const s=(t,a)=>{if(_q.length<200)_q.push({t,m:a.map(fmt).join(' ')});if(!_qt)_qt=setTimeout(flush,16)};
['log','info','warn','error','debug'].forEach(k=>{const o=console[k];console[k]=(...a)=>{s(k,a);o.apply(console,a)}});
addEventListener('error',e=>s('error',[e.message+' (line '+e.lineno+')']));
addEventListener('unhandledrejection',e=>s('error',['Unhandled: '+((e.reason&&e.reason.message)||e.reason)]));
addEventListener('message',e=>{if(e.data&&e.data.ws==='eval'){try{s('log',[(0,eval)(e.data.c)])}catch(x){s('error',[x])}}});
const _blobs=new Map();
try{
  const _co=URL.createObjectURL.bind(URL),_ro=URL.revokeObjectURL.bind(URL);
  URL.createObjectURL=o=>{const u=_co(o);if(o instanceof Blob)_blobs.set(u,o);return u};
  URL.revokeObjectURL=u=>{setTimeout(()=>{_blobs.delete(u);try{_ro(u)}catch(_){}},15000)};
}catch(_){}
const grabBlob=(b,n)=>b.arrayBuffer().then(u=>parent.postMessage({ws:'dl',name:n||'download',type:b.type||'',buf:u},'*',[u])).catch(x=>s('error',['download: '+x]));
const dataBlob=u=>{
  const i=u.indexOf(',');if(i<0)return null;
  const h=u.slice(5,i),m=(h.split(';')[0]||'application/octet-stream'),d=u.slice(i+1);
  if(/;base64/i.test(h)){const bin=atob(d),arr=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)arr[k]=bin.charCodeAt(k);return new Blob([arr],{type:m})}
  return new Blob([decodeURIComponent(d)],{type:m});
};
const grabUrl=(u,n)=>{
  if(!u)return;
  if(_blobs.has(u))return grabBlob(_blobs.get(u),n);
  if(/^data:/i.test(u))return fetch(u).then(r=>r.blob()).catch(()=>dataBlob(u)).then(b=>b?grabBlob(b,n):s('error',['download: invalid data url']));
  if(/^blob:/i.test(u))return fetch(u).then(r=>r.blob()).then(b=>grabBlob(b,n)).catch(x=>s('error',['download: '+x]));
  fetch(u).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>grabBlob(b,n)).catch(()=>parent.postMessage({ws:'dlurl',url:u,name:n||''},'*'));
};
try{navigator.msSaveBlob=navigator.msSaveOrOpenBlob=(b,n)=>{grabBlob(b,n||'download.pdf');return true}}catch(_){}
const dlName=a=>{
  const d=a.getAttribute('download');if(d)return d;
  const b=_blobs.get(a.href);if(b&&b.type==='application/pdf')return 'document.pdf';
  if(/^data:application\/pdf/i.test(a.href)||/\.pdf(\?|#|$)/i.test(a.href))return 'document.pdf';
  return 'download';
};
const dl=a=>{
  const h=a&&a.href;if(!h)return false;
  if(a.hasAttribute('download'))return true;
  if(/^data:application\/pdf/i.test(h))return true;
  const b=_blobs.get(h);
  if(b&&b.type&&!/^text\/html/i.test(b.type))return true;
  if(/^blob:/i.test(h)&&a.target==='_blank')return true;
  return false;
};
const oc=HTMLAnchorElement.prototype.click,od=HTMLAnchorElement.prototype.dispatchEvent;
HTMLAnchorElement.prototype.click=function(){if(dl(this))grabUrl(this.href,dlName(this));else oc.call(this)};
HTMLAnchorElement.prototype.dispatchEvent=function(ev){if(ev&&ev.type==='click'&&dl(this)){grabUrl(this.href,dlName(this));return true}return od.call(this,ev)};
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a&&dl(a)){e.preventDefault();grabUrl(a.href,dlName(a))}},true);
const _wo=window.open;
window.open=function(u,t,f){
  if(typeof u==='string'&&(/^blob:/i.test(u)||/^data:application\/pdf/i.test(u))){grabUrl(u,'document.pdf');return{closed:false,focus(){},close(){},print(){}}}
  const w=_wo?_wo.apply(window,arguments):null;
  if(!w&&typeof u==='string'&&/\.pdf(\?|#|$)/i.test(u))grabUrl(u,'document.pdf');
  return w;
};
const bgc=()=>{const z=e=>e?getComputedStyle(e):null,ok=c=>c&&c!=='transparent'&&c.indexOf('rgba(0, 0, 0, 0)')<0,b=document.body,h=document.documentElement;let c=z(b)&&z(b).backgroundColor;if(!ok(c))c=z(h)&&z(h).backgroundColor;if(!ok(c)){const g=((z(b)&&z(b).backgroundImage)||'')+((z(h)&&z(h).backgroundImage)||''),m=g.match(/rgba?[(][^)]*[)]/);c=m?m[0]:'rgb(255, 255, 255)'}parent.postMessage({ws:'bg',c},'*')};
addEventListener('DOMContentLoaded',bgc);addEventListener('load',()=>{bgc();setTimeout(bgc,450)});
}).toString()+')()<\/script>';

const res=(base,ref)=>{if(/^(\w+:|\/\/|#)/.test(ref))return null;try{return decodeURIComponent(new URL(ref,'http://x/'+base).pathname.slice(1))}catch(e){return null}};
const durl=(f,p)=>{const v=f[p];return v==null?null:typeof v==='object'?v.b:'data:'+mime(p)+';charset=utf-8,'+encodeURIComponent(v)};
function injectHook(h,hook){
  if(/<head\b[^>]*>/i.test(h))return h.replace(/<head\b[^>]*>/i,m=>m+hook);
  if(/<html\b[^>]*>/i.test(h))return h.replace(/<html\b[^>]*>/i,m=>m+hook);
  if(/<!doctype\b[^>]*>/i.test(h))return h.replace(/<!doctype\b[^>]*>/i,m=>m+hook);
  return hook+h;
}
function build(entry){
  const f=F();
  let h=f[entry];
  const hasAssets=Object.keys(f).some(k=>k!==entry&&!k.endsWith('/.keep'));
  if(hasAssets){
    const cache=new Map(),getD=p=>{if(!cache.has(p))cache.set(p,durl(f,p));return cache.get(p)};
    const css=(txt,base)=>txt.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g,(m,u)=>{const p=res(base,u),d=p&&getD(p);return d?`url(${d})`:m});
    h=h.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<(?!script\b|link\b|style\b)[a-z][^>]*>/gi,tag=>{
      if(tag[1]==='s'||tag[1]==='S'){const lo=tag.slice(0,8).toLowerCase();if(lo.startsWith('<script')||lo.startsWith('<style'))return tag}
      return tag.replace(/\b(src|href|poster)=["']([^"']+)["']/gi,(m,a,s)=>{const p=res(entry,s),d=p&&getD(p);return d?`${a}="${d}"`:m});
    });
    h=h.replace(/<link\b[^>]*>/gi,tg=>{if(!/rel=["']?stylesheet/i.test(tg))return tg;const m=tg.match(/href=["']([^"']+)["']/i),p=m&&res(entry,m[1]);return p&&typeof f[p]==='string'?`<style>${css(f[p],p)}</style>`:tg});
    h=h.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi,(m,a,c)=>`<style${a}>${css(c,entry)}</style>`);
    h=h.replace(/<script\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,(m,a,s,b)=>{const p=res(entry,s);return p&&typeof f[p]==='string'?`<script${a}${b}>${f[p].replace(/<\/script/gi,'<\\/script')}<\/script>`:m});
  }
  return injectHook(h,HOOK);
}

const SANDBOX='allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads';
let frame=null,con=[],errN=0,runRaf=0;
const fwi=()=>$('#fwi');
function mountFrame(html){
  cancelAnimationFrame(runRaf);
  const w=fwi();w.innerHTML='';
  const f=document.createElement('iframe');
  f.sandbox=SANDBOX;
  f.allow='clipboard-read; clipboard-write';
  frame=f;
  runRaf=requestAnimationFrame(()=>{
    if(frame!==f||S.view!=='preview')return;
    f.srcdoc=html;
    w.append(f);
  });
}
function run(){
  if(!needP())return;
  if(window.guardRun&&!curMd(true)&&guardRun())return;
  saveNow();
  const f=F(),isH=p=>p&&/\.html?$/i.test(p)&&typeof f[p]==='string';
  const mp=curMd(true);
  if(mp)return runMd(mp);
  const e=isH(S.active)?S.active:isH('index.html')?'index.html':Object.keys(f).find(isH);
  if(!e){const m0=firstMd();return m0?runMd(m0):toast(t('noHtml'))}
  S.mdPath=null;
  S.entry=e;go('preview');con=[];errN=0;drawCon(true);
  mountFrame(build(e));
  placeDock();
}
const conLine=x=>{const p=x.t==='error'?'! ':x.t==='warn'?'~ ':'';return`<div class="${x.t==='in'?'in':x.t}">${esc(p+x.m)}</div>`};
function updateBadges(){[$('#dkBadge'),$('#cbadge')].forEach(b=>{b.hidden=!errN;b.textContent=errN})}
function drawCon(force){
  updateBadges();
  if(!force&&!conOpen())return;
  const c=$('#cl');
  c.innerHTML=con.map(conLine).join('');
  c.scrollTop=c.scrollHeight;
}
function appendCon(items){
  updateBadges();
  if(!conOpen())return;
  const c=$('#cl');
  const tmp=document.createElement('div');
  tmp.innerHTML=items.map(conLine).join('');
  const frag=document.createDocumentFragment();
  while(tmp.firstChild)frag.appendChild(tmp.firstChild);
  c.appendChild(frag);
  while(c.childElementCount>500)c.removeChild(c.firstChild);
  c.scrollTop=c.scrollHeight;
}
const conOpen=()=>$('#con').classList.contains('open');
function openCon(){$('#con').classList.add('open');drawCon(true);dockOpen(false);$('#errbar').classList.remove('on')}
function closeCon(){$('#con').classList.remove('open');$('#ce').blur()}
let errT;
function showErr(){
  const b=$('#errbar');
  b.textContent=errN+' '+t('errs');
  b.classList.add('on');
  clearTimeout(errT);
  errT=setTimeout(()=>b.classList.remove('on'),4500);
}
$('#errbar').onclick=openCon;
$('#bCx').onclick=closeCon;
$('#bEdRun').onclick=run;

function setBg(c){
  const m=(String(c).match(/[\d.]+/g)||[]).map(Number);if(m.length<3)return;
  const a=m.length>3?m[3]:1,v=m.slice(0,3).map(x=>Math.round(x*a+255*(1-a))),lum=(.299*v[0]+.587*v[1]+.114*v[2])/255;
  S.pbar=lum>.62?'#07080c':`rgb(${v[0]},${v[1]},${v[2]})`;
  $('#fw').style.setProperty('--sbg',S.pbar);
  themeBar();
}
function themeBar(){
  const m=$('meta[name=theme-color]');
  if(m)m.content=S.view==='preview'&&S.pbar?S.pbar:(S.theme==='dark'?'#07080c':'#f2f3f7');
}
addEventListener('message',e=>{
  const d=e.data;if(!d||!d.ws||!frame||e.source!==frame.contentWindow)return;
  if(d.ws==='mdx'){mdMsg(d);return}
  if(d.ws==='bg'){setBg(d.c);return}
  if(d.ws==='dl'){saveBlob(new Blob([d.buf],{type:d.type||mime(d.name)}),safeName(d.name),null,true);return}
  if(d.ws==='dlurl'){
    const a=document.createElement('a');a.href=d.url;if(d.name)a.download=safeName(d.name);a.target='_blank';a.rel='noopener';a.style.display='none';
    document.body.appendChild(a);a.click();a.remove();
    return;
  }
  const items=d.ws===2&&Array.isArray(d.b)?d.b:[d];
  let hadErr=false;
  for(const it of items){
    con.push(it);
    if(it.t==='error'){errN++;hadErr=true}
    if(con.length>500){const old=con.shift();if(old.t==='error')errN=Math.max(0,errN-1)}
  }
  appendCon(items);
  if(hadErr&&!conOpen())showErr();
});
function evalCon(){
  const inp=$('#ce');if(!inp.value||!frame)return;
  const item={t:'in',m:'› '+inp.value};
  con.push(item);if(con.length>500){const old=con.shift();if(old.t==='error')errN=Math.max(0,errN-1)}
  frame.contentWindow.postMessage({ws:'eval',c:inp.value},'*');
  inp.value='';appendCon([item]);
}
$('#ce').onkeydown=e=>{if(e.key==='Enter')evalCon()};
$('#bEval').onclick=evalCon;
$('#bClr').onclick=()=>{con=[];errN=0;drawCon(true);$('#errbar').classList.remove('on')};


/* ---------- Markdown: Preview & Export ---------- */
const firstMd=()=>Object.keys(F()).find(k=>isMd(k)&&typeof F()[k]==='string');
function curMd(strict){
  const f=F(),ok=q=>q&&isMd(q)&&typeof f[q]==='string';
  if(S.view==='preview'&&ok(S.mdPath))return S.mdPath;
  if(ok(S.active))return S.active;
  return strict?null:(firstMd()||null);
}
const mdPrefs=()=>{try{return JSON.parse(localStorage.wsMdPrefs||'null')||{}}catch(_){return{}}};
const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
function mdBuild(p,standalone){
  const f=F(),prefs=mdPrefs();
  const html=MD.page(f[p],{
    prefs:standalone?null:prefs,
    theme:prefs.th&&standalone?prefs.th:(S.theme==='dark'?'dark':'light'),
    standalone:!!standalone,
    img:u=>{const q=res(p,u),d=q&&durl(f,q);return d||u}
  });
  return standalone?html:html.replace('<head>','<head>'+HOOK);
}
function runMd(p){
  saveNow();
  S.mdPath=p;S.entry=p;go('preview');con=[];errN=0;drawCon(true);
  mountFrame(mdBuild(p));
  placeDock();
}
const mdBase=p=>safeName((p||'document').split('/').pop().replace(/\.[^.]+$/,''));
function mdExport(kind){
  const p=curMd();
  if(!p)return toast(t('noMd'));
  saveNow();
  const f=F(),src=f[p],name=mdBase(p);
  if(kind==='menu'){
    sheet(t('mdExport'),[
      {ic:'doc',l:t('exPdf'),f:()=>mdExport('pdf')},
      {ic:'fileHtml',l:t('exHtml'),f:()=>mdExport('html')},
      {ic:'file',l:t('exDocx'),f:()=>mdExport('docx')},
      {ic:'fileMd',l:t('exMd'),f:()=>mdExport('md')}
    ]);
  }else if(kind==='html'){
    saveBlob(new Blob([mdBuild(p,true)],{type:'text/html'}),name+'.html');
  }else if(kind==='docx'){
    try{saveBlob(new Blob([zipBuild(MD.docx(src,{title:name}))],{type:DOCX_MIME}),name+'.docx')}catch(err){toast('DOCX: '+err.message)}
  }else if(kind==='md'){
    saveBlob(new Blob([src],{type:'text/markdown'}),p.split('/').pop(),src);
  }else if(kind==='pdf'){
    const ready=S.view==='preview'&&frame&&S.mdPath===p;
    if(!ready)runMd(p);
    toast(t('pdfHint'));
    setTimeout(()=>{try{frame.contentWindow.postMessage({ws:'mdcmd',c:'print'},'*')}catch(_){}},ready?350:1100);
  }
}
function mdMsg(d){
  if(d.pref){try{localStorage.wsMdPrefs=JSON.stringify(d.pref)}catch(_){}}
  if(d.ex)mdExport(d.ex);
  if(d.copy&&navigator.clipboard)navigator.clipboard.writeText(d.copy).then(()=>toast(t('copied'))).catch(()=>{});
  if(d.open){
    const q=res(S.mdPath||'',String(d.open).split('#')[0]);
    if(q&&isMd(q)&&typeof F()[q]==='string')runMd(q);
    else if(q&&F()[q]!=null)toast(q);
  }
}

/* ---------- Floating Preview Dock ---------- */
const dock=$('#dock'),fab=$('#dkFab');
let DK;try{DK=JSON.parse(localStorage.wsDock)}catch(_){}
DK=DK&&DK.s?DK:{s:'r',y:.82};
let dkT,idleT;
function dockOpen(o){
  dock.classList.toggle('open',!!o);
  clearTimeout(dkT);clearTimeout(idleT);
  if(o){dock.classList.remove('idle');dkT=setTimeout(()=>dockOpen(false),5000)}
  else idleT=setTimeout(()=>dock.classList.add('idle'),2200);
}
function placeDock(){
  const H=window.visualViewport?window.visualViewport.height:innerHeight,cs=getComputedStyle($('#probe')),
    st=parseFloat(cs.paddingTop)||0,sb=parseFloat(cs.paddingBottom)||0,h=dock.offsetHeight||56,
    y=Math.max(st+10,Math.min(H-sb-h-10,DK.y*H-h/2));
  dock.style.top=y+'px';
  dock.classList.toggle('l',DK.s==='l');
  dock.style.left=DK.s==='l'?'10px':'auto';
  dock.style.right=DK.s==='l'?'auto':'10px';
}
(()=>{
  let st=null;
  fab.addEventListener('pointerdown',e=>{
    st={x:e.clientX,y:e.clientY,moved:false,o:dock.classList.contains('open')};
    dock.classList.remove('idle');
    try{fab.setPointerCapture(e.pointerId)}catch(_){}
  });
  fab.addEventListener('pointermove',e=>{
    if(!st)return;
    const dx=e.clientX-st.x,dy=e.clientY-st.y;
    if(!st.moved&&Math.hypot(dx,dy)>8){st.moved=true;dockOpen(false)}
    if(st.moved){
      const pr=$('#v-preview').getBoundingClientRect(),w=dock.offsetWidth,h=dock.offsetHeight;
      dock.style.right='auto';
      dock.style.left=Math.max(4,Math.min(pr.width-w-4,e.clientX-pr.left-w/2))+'px';
      dock.style.top=Math.max(4,Math.min(pr.height-h-4,e.clientY-pr.top-h/2))+'px';
    }
  });
  const end=()=>{
    if(!st)return;
    const s=st;st=null;
    if(s.moved){
      const r=dock.getBoundingClientRect(),pr=$('#v-preview').getBoundingClientRect(),H=window.visualViewport?window.visualViewport.height:innerHeight;
      DK={s:(r.left+r.width/2-pr.left)<pr.width/2?'l':'r',y:(r.top-pr.top+r.height/2)/H};
      localStorage.wsDock=JSON.stringify(DK);placeDock();dockOpen(false);
    }else dockOpen(!s.o);
  };
  fab.addEventListener('pointerup',end);
  fab.addEventListener('pointercancel',()=>{st=null});
  $('#dkActs').onclick=e=>{
    const b=e.target.closest('[data-k]');if(!b)return;
    const k=b.dataset.k;dockOpen(false);
    if(k==='back')go('editor');
    else if(k==='reload')run();
    else if(k==='con')openCon();
  };
})();

/* ---------- ZIP & HTML Import / Export ---------- */
const crcT=(()=>{const a=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;a[n]=c>>>0}return a})();
const crc=u=>{let c=-1;for(let i=0;i<u.length;i++)c=crcT[(c^u[i])&255]^(c>>>8);return(c^-1)>>>0};
function zipBuild(files){
  const en=new TextEncoder(),parts=[],cd=[];let off=0,n=0;
  for(const[p,v]of Object.entries(files)){
    const nm=en.encode(p),d=typeof v==='string'?en.encode(v):b64d(v.b),c=crc(d);n++;
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
    const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(14,0x21,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,nm.length,true);e.setUint32(42,off,true);
    parts.push(h.buffer,nm,d);cd.push(e.buffer,nm);off+=30+nm.length+d.length;
  }
  let cs=0;cd.forEach(x=>cs+=x.byteLength);
  const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,n,true);z.setUint16(10,n,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
  return new Blob([...parts,...cd,z.buffer],{type:'application/zip'});
}
async function zipRead(buf){
  const u=new Uint8Array(buf),v=new DataView(buf),dc=new TextDecoder();
  let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw 0;
  const cnt=v.getUint16(e+10,true);let o=v.getUint32(e+16,true);const L=[];
  for(let i=0;i<cnt;i++){
    const nl=v.getUint16(o+28,true);
    L.push({m:v.getUint16(o+10,true),cs:v.getUint32(o+20,true),lo:v.getUint32(o+42,true),name:dc.decode(u.subarray(o+46,o+46+nl))});
    o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true);
  }
  const ns=L.map(x=>x.name).filter(n=>!n.startsWith('__MACOSX')),fi=ns[0]&&ns[0].split('/')[0],strip=fi&&ns.every(n=>n.startsWith(fi+'/'))?fi+'/':'',out={};
  for(const x of L){
    let n=x.name;if(n.endsWith('/')||n.startsWith('__MACOSX')||n.includes('.DS_Store'))continue;
    n=n.slice(strip.length);if(!n)continue;
    const ds=x.lo+30+v.getUint16(x.lo+26,true)+v.getUint16(x.lo+28,true);let d=u.subarray(ds,ds+x.cs);
    if(x.m===8)d=new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else if(x.m!==0)continue;
    out[n]=TXT.test(n)?dc.decode(d):{b:'data:'+mime(n)+';base64,'+b64e(d)};
  }
  return out;
}
const safeName=n=>(n||'project').replace(/[\\/:*?"<>|]/g,'-').trim()||'project';
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches;
async function saveBlob(blob,name,text,fromPreview){
  const type=blob.type||mime(name)||'application/octet-stream';
  const url=URL.createObjectURL(blob);
  const triggerDl=()=>{const a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();a.remove()};
  if(!isIOS&&text==null){
    triggerDl();
    toast(t('downloaded')+': '+name);
    setTimeout(()=>URL.revokeObjectURL(url),180000);
    return;
  }
  const file=new File([blob],name,{type}),can=!!(navigator.canShare&&navigator.canShare({files:[file]}));
  if(can&&!fromPreview){
    try{await navigator.share({files:[file]});URL.revokeObjectURL(url);return}
    catch(e){if(e.name==='AbortError'){URL.revokeObjectURL(url);return}}
  }
  if(!isIOS&&fromPreview){
    triggerDl();
    toast(t('downloaded')+': '+name);
    setTimeout(()=>URL.revokeObjectURL(url),180000);
    return;
  }
  const a=document.createElement('a');a.href=url;a.download=name;a.className='dllink';a.textContent=t('tapDl')+' '+name;
  const it=[];
  if(can)it.push({ic:'download',l:t('saveFiles')+': '+name,f:()=>navigator.share({files:[file]}).catch(()=>{})});
  if(text!=null&&navigator.clipboard)it.push({ic:'copy',l:t('copy'),keep:1,f:()=>navigator.clipboard.writeText(text).then(()=>toast(t('copied')))});
  sheet(t('save'),it,a);setTimeout(()=>URL.revokeObjectURL(url),180000);
}
const exportProj=p=>saveBlob(zipBuild(p.files),safeName(p.name)+'.zip');
function exportFile(p){const v=F()[p],tx=typeof v==='string';saveBlob(new Blob([tx?v:b64d(v.b)],{type:mime(p)}),p.split('/').pop(),tx?v:null)}
function dlSheet(){
  if(!needP())return;saveNow();
  const it=[];
  if(S.active&&F()[S.active]!=null)it.push({ic:'file',l:t('dlFile')+': '+S.active.split('/').pop(),f:()=>exportFile(S.active)});
  it.push({ic:'download',l:t('dlZip'),f:()=>exportProj(S.cur)});
  sheet(t('save'),it);
}
$('#bImp').onclick=()=>$('#fImp').click();
$('#bImp2').onclick=()=>$('#fImp').click();
$('#fImp').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    if(/\.html?$/i.test(f.name)){
      const html=await f.text();
      const p={id:uid(),name:f.name.replace(/\.html?$/i,'')||'HTML Project',files:{[f.name]:html},updated:Date.now()};
      await dbPut(p);S.projects.push(p);renderProjects();toast(t('imported'));openProject(p);
      return;
    }
    if(/\.(md|markdown|mdown|mkd|txt)$/i.test(f.name)){
      const txt=await f.text();
      const p={id:uid(),name:f.name.replace(/\.[^.]+$/,'')||'Markdown',files:{[f.name]:txt},updated:Date.now()};
      await dbPut(p);S.projects.push(p);renderProjects();toast(t('imported'));openProject(p);
      if(isMd(f.name))run();
      return;
    }
    const files=await zipRead(await f.arrayBuffer());
    if(!Object.keys(files).length)throw 0;
    const p={id:uid(),name:f.name.replace(/\.zip$/i,''),files,updated:Date.now()};
    await dbPut(p);S.projects.push(p);renderProjects();toast(t('imported'));
  }catch(x){toast((x&&x.message)||t('badZip'))}
};

/* ---------- Settings / i18n ---------- */
function applyLang(){
  document.documentElement.lang=S.lang;
  document.documentElement.dir=S.lang==='ar'?'rtl':'ltr';
  $$('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
  $('#ce').dir='ltr';
  localStorage.wsLang=S.lang;
  renderProjects();
}
function applyTheme(){
  document.documentElement.dataset.theme=S.theme;
  localStorage.wsTheme=S.theme;
  themeBar();
}
const EDGE=()=>localStorage.wsEdge==='1';
function applyEdge(){document.body.classList.toggle('edge',EDGE())}
const settings=()=>sheet(t('settings'),[
  {ic:'moon',l:t('theme'),v:t(S.theme==='dark'?'dark':'light'),f:()=>{S.theme=S.theme==='dark'?'light':'dark';applyTheme()}},
  {ic:'globe',l:t('lang'),v:t('langVal'),f:()=>{S.lang=S.lang==='ar'?'en':'ar';applyLang();go(S.view)}},
  {ic:'expand',l:t('edge'),v:t(EDGE()?'on':'off'),f:()=>{localStorage.wsEdge=EDGE()?'0':'1';applyEdge()}}
]);
$('#bSet').onclick=settings;

/* ---------- Editor Toolbar & iPhone Viewport ---------- */
const setFs=n=>{
  S.fs=Math.max(11,Math.min(22,n));
  localStorage.wsFs=S.fs;
  const e=$('.ed');
  e.style.setProperty('--fs',S.fs+'px');
  e.style.setProperty('--lh',Math.round(S.fs*1.6)+'px');
};
setFs(+localStorage.wsFs||14);
$('#bUndo').onclick=()=>{ta.focus();document.execCommand('undo')};
$('#bRedo').onclick=()=>{ta.focus();document.execCommand('redo')};
$('#bMore').onclick=()=>{
  if(!needP())return;
  sheet(S.cur.name,[
    {ic:'type',l:t('fontUp'),keep:1,f:()=>{setFs(S.fs+1);toast(S.fs+'px')}},
    {ic:'type',l:t('fontDown'),keep:1,f:()=>{setFs(S.fs-1);toast(S.fs+'px')}},
    ...(S.active&&isMd(S.active)?[{ic:'eye',l:t('mdPreview'),f:run},{ic:'doc',l:t('mdExport'),f:()=>mdExport('menu')}]:[]),
    {ic:'download',l:t('save'),f:dlSheet},
    {ic:'gear',l:t('settings'),f:settings}
  ]);
};

const vv=window.visualViewport;
function fit(){
  const h=vv?vv.height:innerHeight;
  document.documentElement.style.setProperty('--vh',h+'px');
  document.body.classList.toggle('kb',vv?innerHeight-vv.height>150:false);
  scrollTo(0,0);
  if(S.view==='preview')placeDock();
}
if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',()=>scrollTo(0,0))}
addEventListener('orientationchange',()=>setTimeout(fit,250));

/* ---------- Init ---------- */
(async()=>{
  S.projects=await dbAll();
  if(!S.projects.length){const p=newP('My First Project');await dbPut(p);S.projects.push(p)}
  icons();applyLang();applyTheme();applyEdge();go('projects');
})();

if('serviceWorker' in navigator){
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)saveNow().finally(()=>location.reload())});
  addEventListener('load',()=>navigator.serviceWorker.register('service-worker.js').catch(()=>{}));
}
