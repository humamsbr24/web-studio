/* Web Studio: safe ZIP import, project detection, production preview */
const LIM={zip:60e6,total:150e6,file:25e6,count:3000};
const fail=m=>{throw new Error(m)};
async function inflate(d,max){
  if(typeof DecompressionStream==='undefined')fail('يلزم iOS 16.4 أو أحدث لفك الضغط');
  const r=new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),a=[];let n=0;
  for(;;){const{done,value}=await r.read();if(done)break;n+=value.length;if(n>max){r.cancel();fail('ملف يتجاوز الحد المسموح')}a.push(value)}
  return new Uint8Array(await new Blob(a).arrayBuffer());
}
zipRead=async function(buf){
  if(buf.byteLength>LIM.zip)fail('الأرشيف أكبر من 60MB');
  const u=new Uint8Array(buf),v=new DataView(buf),dc=new TextDecoder();
  let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)fail('ملف ZIP تالف أو غير صالح');
  const cnt=v.getUint16(e+10,true);let o=v.getUint32(e+16,true),L=[],total=0;
  if(cnt===0xffff||o===0xffffffff)fail('صيغة ZIP64 غير مدعومة');
  for(let i=0;i<cnt;i++){
    const nl=v.getUint16(o+28,true),name=dc.decode(u.subarray(o+46,o+46+nl)).replace(/\\/g,'/');
    const x={name,enc:v.getUint16(o+8,true)&1,m:v.getUint16(o+10,true),cs:v.getUint32(o+20,true),size:v.getUint32(o+24,true),lo:v.getUint32(o+42,true)};
    o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true);
    if(name.endsWith('/')||/(^|\/)(__MACOSX|node_modules|\.git)\/|\.DS_Store$/.test(name))continue;
    if(/^\/|^[a-z]:|(^|\/)\.\.(\/|$)|\0/i.test(name)||/(^|\/)(__proto__|constructor|prototype)(\/|$)/.test(name))fail('مسار غير آمن: '+name);
    if(x.enc)fail('الأرشيف محمي بكلمة مرور');
    if(x.m!==0&&x.m!==8)fail('طريقة ضغط غير مدعومة: '+name);
    L.push(x);
  }
  if(L.length>LIM.count)fail('عدد الملفات أكبر من '+LIM.count);
  while(L.length){const top=L[0].name.split('/')[0]+'/';if(!L.every(x=>x.name.startsWith(top)))break;L.forEach(x=>x.name=x.name.slice(top.length))}
  const out={};
  for(const x of L){
    const s=x.lo+30+v.getUint16(x.lo+26,true)+v.getUint16(x.lo+28,true);let d=u.subarray(s,s+x.cs);
    const max=Math.min(LIM.file,LIM.total-total);
    if(x.size>max)fail('حجم الملفات بعد الفك يتجاوز الحد: '+x.name);
    if(x.m===8)d=await inflate(d,max);
    total+=d.length;
    const text=TXT.test(x.name)||/(^|\/)(\.gitignore|\.npmrc|\.env[\w.]*|LICENSE)$/.test(x.name);
    out[x.name]=text?dc.decode(d):{b:'data:'+mime(x.name)+';base64,'+b64e(d)};
  }
  return out;
};
function detect(f){
  const ks=Object.keys(f),pk=ks.filter(k=>/(^|\/)package\.json$/.test(k)).sort((a,b)=>a.split('/').length-b.split('/').length)[0];
  let j={},bad=false;if(pk)try{j=JSON.parse(f[pk])}catch(_){bad=true}
  const deps={...j.dependencies,...j.devDependencies},h=typeof f['index.html']==='string'?f['index.html']:'';
  const dist=['dist','build'].find(d=>typeof f[d+'/index.html']==='string');
  const needsBuild=/src=["'][^"']+\.(tsx?|jsx)["']/i.test(h)||(!!(deps.vite||deps.react)&&(!h||/src=["']\/?src\//.test(h)));
  return{pk,bad,deps,scripts:j.scripts||{},react:!!deps.react,vite:!!deps.vite,ts:!!deps.typescript||ks.some(k=>/\.tsx?$/.test(k)),dist,needsBuild};
}
const baseBuild=build;
build=function(entry){
  const m=/^(dist|build)\/index\.html$/.exec(entry);if(!m)return baseBuild(entry);
  const cur=S.cur,sub={};
  for(const[k,v]of Object.entries(cur.files))if(k.startsWith(m[1]+'/'))sub[k.slice(m[1].length+1)]=v;
  sub['index.html']=sub['index.html'].replace(/\b(src|href)=(["'])\/(?:[^"']*?\/)?(assets\/)/g,'$1=$2$3');
  S.cur={...cur,files:sub};
  try{return baseBuild('index.html')}finally{S.cur=cur}
};
function guardRun(){
  const d=detect(F());if(!d.needsBuild)return false;
  if(d.dist){saveNow();S.mdPath=null;S.entry=d.dist+'/index.html';go('preview');con=[];errN=0;drawCon(true);mountFrame(build(S.entry));placeDock()}
  else studioInfo(S.cur);
  return true;
}
async function studioInfo(p){
  const d=detect(p.files),y=b=>b?'✓':'✗',est=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate():null;
  const kept=navigator.storage&&navigator.storage.persist?await navigator.storage.persist():false;
  const el=document.createElement('pre');el.dir='auto';el.style.cssText='white-space:pre-wrap;max-height:50vh;overflow:auto;font-size:13px;padding:8px';
  el.textContent=[
    d.needsBuild?(d.dist?'يعرض التشغيل نسخة الإنتاج من '+d.dist+'/':'هذا مشروع يحتاج بناءً (Node.js) ولا يمكن تشغيله هنا. ابنِه بـ GitHub Actions ثم استورد مجلد dist. التحرير والحفظ والتصدير تعمل.'):'مشروع ثابت: يعمل بزر التشغيل.',
    d.pk?'package.json: '+d.pk+(d.bad?' (غير صالح)':''):'لا يوجد package.json',
    `React ${y(d.react)}  Vite ${y(d.vite)}  TypeScript ${y(d.ts)}`,
    ...Object.entries(d.scripts).map(([k,v])=>`npm run ${k}: ${v}`),
    Object.keys(d.deps).length?'الاعتماديات: '+Object.keys(d.deps).join(', '):'',
    '— المتصفح —',
    `WebAssembly ${y(window.WebAssembly)}  ServiceWorker ${y('serviceWorker' in navigator)}`,
    `SharedArrayBuffer ${y(window.SharedArrayBuffer)}  Isolation ${y(window.crossOriginIsolated)}`,
    `IndexedDB ${y(window.indexedDB)}  OPFS ${y(navigator.storage&&navigator.storage.getDirectory)}`,
    est?`التخزين: ${(est.usage/1e6).toFixed(1)} من ${(est.quota/1e6).toFixed(0)} MB`:'',
    kept?'التخزين الدائم: ممنوح':'التخزين غير مضمون: قد يمسحه iOS، صدّر ZIP دورياً.'
  ].filter(Boolean).join('\n');
  sheet('فحص المشروع',[],el);
}
/* صور يشير إليها كود JavaScript بمسار نصي */
const dataBuild=build;
build=function(entry){
  const root=entry.slice(0,entry.lastIndexOf('/')+1),f=S.cur.files;
  return dataBuild(entry).replace(/(["'`])\.?\/?((?:src\/)?assets\/[^"'`\s<>]+\.(?:png|jpe?g|webp|gif|svg))\1/g,(m,q,p)=>{const k=root+p;return f[k]==null?m:q+durl(f,k)+q});
};
