'use strict';
/* =====================================================================
   Web Studio — Markdown Engine (بدون مكتبات خارجية)
   - محلل Markdown (CommonMark + GFM): عناوين، قوائم متداخلة، جداول، مهام،
     كود مع تلوين، اقتباسات، صور، روابط، هوامش، فواصل، HTML آمن
   - عارض احترافي: فهرس، بحث، 3 أنماط، حجم خط، RTL/LTR تلقائي، طباعة
   - تصدير: HTML مستقل، DOCX (Word)، PDF عبر الطباعة
   ===================================================================== */
const MD=(()=>{
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const escA=s=>esc(s).replace(/"/g,'&quot;');
  const RTL_RE=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  const LTR_RE=/[A-Za-z]/;
  const dirOf=s=>{const t=String(s).replace(/<[^>]*>|`[^`]*`|https?:\/\/\S+/g,'');for(const c of t){if(RTL_RE.test(c))return'rtl';if(LTR_RE.test(c))return'ltr'}return'auto'};
  /* اتجاه الكتلة: يتبع اتجاه المستند إلا إذا كانت الفقرة بوضوح بالاتجاه المعاكس */
  const bdir=(s,doc,plain)=>{
    doc=doc||'rtl';if(plain)return doc;
    const t=String(s).replace(/<[^>]*>|`[^`]*`|https?:\/\/\S+|\[\^?[^\]]*\]/g,'');
    let r=0,l=0;for(const c of t){if(RTL_RE.test(c))r++;else if(LTR_RE.test(c))l++}
    if(r+l<14)return doc;
    const opp=doc==='rtl'?l/(r+l):r/(r+l);
    return opp>=.75?(doc==='rtl'?'ltr':'rtl'):doc;
  };

  /* ---------- Slug / ids ---------- */
  const slugify=s=>{
    let x=String(s).toLowerCase().replace(/<[^>]*>/g,'').replace(/[`*_~\[\]()!#>.:,;'"،؛؟?|\\\/+=@%^&${}<>]/g,'').trim().replace(/\s+/g,'-');
    return x||'section';
  };

  /* ---------- Safe URL ---------- */
  const safeUrl=u=>{
    u=String(u).trim();
    if(/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/|data:image\/(png|jpe?g|gif|webp|svg\+xml);)/i.test(u)||!/^[a-z][a-z0-9+.-]*:/i.test(u))return u;
    return '#';
  };

  /* ---------- Syntax highlight for code blocks ---------- */
  const KW={
    js:'break|case|catch|class|const|continue|default|delete|do|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|of|return|super|switch|this|throw|try|typeof|var|void|while|async|await|yield|null|undefined|true|false',
    py:'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|try|while|with|yield|True|False|self',
    sh:'if|then|else|elif|fi|for|while|do|done|case|esac|function|in|return|export|local|echo|cd|sudo|apt|winget|npm|pip|git|choco|scoop|brew|install|set|get',
    ps:'if|else|elseif|foreach|for|while|do|switch|function|param|return|try|catch|finally|throw|Get|Set|New|Remove|Install|Import|Export|Invoke|Start|Stop|Write|Out|Select|Where|ForEach',
    sql:'select|from|where|insert|into|values|update|set|delete|create|table|drop|alter|join|left|right|inner|outer|on|group|by|order|having|limit|and|or|not|null|as|distinct|union|index|primary|key|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DROP|ALTER|JOIN|ON|GROUP|BY|ORDER|HAVING|LIMIT|AND|OR|NOT|NULL|AS',
    c:'auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|register|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|class|public|private|protected|new|delete|this|namespace|using|template|bool|true|false|null|nullptr|string|var|fn|let|mut|pub|impl|use|mod|match|func|package|interface|type|go|defer|chan'
  };
  const LMAP={javascript:'js',js:'js',jsx:'js',ts:'js',tsx:'js',typescript:'js',json:'js',node:'js',mjs:'js',python:'py',py:'py',bash:'sh',sh:'sh',shell:'sh',zsh:'sh',console:'sh',cmd:'sh',bat:'sh',batch:'sh',winget:'sh',powershell:'ps',ps1:'ps',pwsh:'ps',sql:'sql',c:'c',cpp:'c','c++':'c',cs:'c',csharp:'c',java:'c',go:'c',rust:'c',rs:'c',kotlin:'c',swift:'c',php:'c',css:'css',scss:'css',html:'html',xml:'html',svg:'html',vue:'html',yaml:'yml',yml:'yml',toml:'yml',ini:'yml',md:'md',markdown:'md'};
  function hlCode(code,lang){
    const k=LMAP[(lang||'').toLowerCase()];
    const h=esc(code);
    if(!k)return h;
    if(k==='html')return h.replace(/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[\w-]+|\/?&gt;)|("[^"\n]*"|'[^'\n]*')|([\w:-]+)(?==)/g,(m,c,t,s,a)=>c?`<i class="c">${c}</i>`:t?`<i class="k">${t}</i>`:s?`<i class="s">${s}</i>`:`<i class="a">${a}</i>`);
    if(k==='css')return h.replace(/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|(#[0-9a-fA-F]{3,8}\b|\b\d[\w.%]*)|(@[\w-]+)|([\w-]+)(?=\s*:)/g,(m,c,s,n,at,p)=>c?`<i class="c">${c}</i>`:s?`<i class="s">${s}</i>`:n?`<i class="n">${n}</i>`:at?`<i class="k">${at}</i>`:`<i class="a">${p}</i>`);
    if(k==='yml')return h.replace(/(#.*)|("[^"\n]*"|'[^'\n]*')|^(\s*-?\s*)([\w.-]+)(?=\s*:)|\b(true|false|null|\d[\d.]*)\b/gm,(m,c,s,ind,key,n)=>c?`<i class="c">${c}</i>`:s?`<i class="s">${s}</i>`:key?`${ind}<i class="a">${key}</i>`:`<i class="n">${n}</i>`);
    if(k==='md')return h;
    const cm=(k==='py'||k==='sh'||k==='ps')?'(#.*)':'(\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/)';
    const re=new RegExp(cm+'|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|(^|[\\s(=;|&,{])(--?[A-Za-z][\\w-]*)|\\b('+KW[k]+')\\b|\\b(\\d[\\w.]*)\\b|([A-Za-z_$][\\w$]*)(?=\\()','gm');
    return h.replace(re,(m,c,s,pre,fl,kw,n,f)=>c?`<i class="c">${c}</i>`:s?`<i class="s">${s}</i>`:fl?`${pre}<i class="a">${fl}</i>`:kw?`<i class="k">${kw}</i>`:n?`<i class="n">${n}</i>`:`<i class="f">${f}</i>`);
  }

  /* ---------- Inline parser ---------- */
  function inline(src,ctx){
    const keep=[];
    const hold=h=>{keep.push(h);return '\u0000'+(keep.length-1)+'\u0000'};
    let s=src;
    // escapes
    s=s.replace(/\\([\\`*_{}\[\]()#+\-.!|~<>$])/g,(m,c)=>hold(esc(c)));
    // code spans
    s=s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g,(m,t,c)=>hold(`<code>${esc(c.replace(/^ (.*) $/,'$1'))}</code>`));
    // raw inline html (safe subset)
    s=s.replace(/<(\/?)(b|strong|i|em|u|s|del|ins|mark|sub|sup|kbd|br|small|abbr|cite|q|span)(\s[^<>]*)?\s*\/?>/gi,(m,sl,tag,at)=>{
      tag=tag.toLowerCase();
      if(tag==='br')return hold('<br>');
      if(/^(span|abbr)$/.test(tag)){const tt=at&&at.match(/title\s*=\s*"([^"]*)"/i);return hold(sl?`</${tag}>`:`<${tag}${tt?` title="${escA(tt[1])}"`:''}>`)}
      return hold(`<${sl}${tag}>`);
    });
    // autolinks <http://...>
    s=s.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/gi,(m,u)=>hold(`<a href="${escA(safeUrl(u))}" target="_blank" rel="noopener">${esc(u)}</a>`));
    // images
    s=s.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)/g,(m,alt,u,ti)=>{
      const r=ctx&&ctx.img?ctx.img(u):u;
      return hold(`<img src="${escA(safeUrl(r))}" alt="${escA(alt)}"${ti?` title="${escA(ti)}"`:''} loading="lazy">`);
    });
    // links
    s=s.replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?([^)\s>]*)>?(?:\s+"([^"]*)")?\s*\)/g,(m,txt,u,ti)=>{
      const ext=/^https?:/i.test(u);
      return hold(`<a href="${escA(safeUrl(u))}"${ti?` title="${escA(ti)}"`:''}${ext?' target="_blank" rel="noopener"':''}>`)+txt+hold('</a>');
    });
    // reference links  [text][ref]
    s=s.replace(/\[([^\]]+)\]\[([^\]]*)\]/g,(m,txt,ref)=>{
      const k=(ref||txt).toLowerCase(),d=ctx&&ctx.refs&&ctx.refs[k];
      if(!d)return m;
      return hold(`<a href="${escA(safeUrl(d.u))}"${d.t?` title="${escA(d.t)}"`:''} target="_blank" rel="noopener">`)+txt+hold('</a>');
    });
    // footnote refs
    s=s.replace(/\[\^([^\]\s]+)\]/g,(m,id)=>{
      if(!ctx||!ctx.fn||!(id in ctx.fn.defs))return m;
      let n=ctx.fn.order.indexOf(id);if(n<0){ctx.fn.order.push(id);n=ctx.fn.order.length-1}
      return hold(`<sup class="fnref" id="fnr-${escA(id)}"><a href="#fn-${escA(id)}">${n+1}</a></sup>`);
    });
    // bare URLs
    s=s.replace(/(^|[\s(،])((?:https?:\/\/)[^\s<>()\u0000]+[^\s<>().,;:!?'"،؛\u0000])/g,(m,p,u)=>p+hold(`<a href="${escA(u)}" target="_blank" rel="noopener">${esc(u)}</a>`));
    // escape the rest
    s=esc(s);
    // emphasis
    s=s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g,'<strong><em>$1</em></strong>')
       .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g,'<strong>$1</strong>')
       .replace(/(^|[^\w*])__(?=\S)([\s\S]*?\S)__(?![\w])/g,'$1<strong>$2</strong>')
       .replace(/\*(?=\S)([^*\n]*?\S)\*/g,'<em>$1</em>')
       .replace(/(^|[^\w_])_(?=\S)([^_\n]*?\S)_(?![\w])/g,'$1<em>$2</em>')
       .replace(/~~(?=\S)([\s\S]*?\S)~~/g,'<del>$1</del>')
       .replace(/==(?=\S)([\s\S]*?\S)==/g,'<mark>$1</mark>')
       .replace(/ {2,}\n/g,'<br>\n').replace(/\\\n/g,'<br>\n');
    // emoji shortcodes (small set)
    s=s.replace(/:(warning|check|x|star|bulb|fire|rocket|info|tada):/g,(m,k)=>({warning:'⚠️',check:'✅',x:'❌',star:'⭐',bulb:'💡',fire:'🔥',rocket:'🚀',info:'ℹ️',tada:'🎉'})[k]);
    // restore
    let guard=0;
    while(/\u0000\d+\u0000/.test(s)&&guard++<5)s=s.replace(/\u0000(\d+)\u0000/g,(m,i)=>keep[+i]);
    return s;
  }
  const plainText=h=>h.replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&');

  /* ---------- Block parser → tokens ---------- */
  const isBlank=l=>/^\s*$/.test(l);
  const reHr=/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
  const reAtx=/^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+\s*)?$/;
  const reFence=/^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
  const reList=/^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
  const reQuote=/^ {0,3}>\s?/;
  const reTblSep=/^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
  const reHtmlBlock=/^\s*<(\/?)(div|p|details|summary|table|thead|tbody|tr|td|th|center|section|br|hr|img|a|h[1-6]|figure|figcaption|video|audio|kbd|ul|ol|li|blockquote|pre)\b/i;

  function splitRow(l){
    l=l.trim();if(l.startsWith('|'))l=l.slice(1);if(l.endsWith('|')&&!l.endsWith('\\|'))l=l.slice(0,-1);
    const out=[];let cur='',inCode=false;
    for(let i=0;i<l.length;i++){
      const c=l[i];
      if(c==='`')inCode=!inCode;
      if(c==='\\'&&l[i+1]==='|'){cur+='|';i++;continue}
      if(c==='|'&&!inCode){out.push(cur.trim());cur=''}else cur+=c;
    }
    out.push(cur.trim());return out;
  }

  function parseBlocks(lines,ctx){
    const out=[];let i=0;
    while(i<lines.length){
      let l=lines[i];
      if(isBlank(l)){i++;continue}
      // fenced code
      let m=l.match(reFence);
      if(m){
        const ch=m[1][0],len=m[1].length,lang=m[2],buf=[];i++;
        while(i<lines.length&&!(new RegExp('^ {0,3}\\'+ch+'{'+len+',}\\s*$').test(lines[i])))buf.push(lines[i++]);
        i++;out.push({t:'code',lang,text:buf.join('\n')});continue;
      }
      // indented code
      if(/^( {4}|\t)/.test(l)&&!(out.length&&out[out.length-1].t==='p'&&false)){
        const buf=[];
        while(i<lines.length&&(/^( {4}|\t)/.test(lines[i])||(isBlank(lines[i])&&i+1<lines.length&&/^( {4}|\t)/.test(lines[i+1]))))buf.push(lines[i++].replace(/^( {4}|\t)/,''));
        out.push({t:'code',lang:'',text:buf.join('\n')});continue;
      }
      // atx heading
      m=l.match(reAtx);
      if(m){out.push({t:'h',n:m[1].length,text:m[2]});i++;continue}
      // hr
      if(reHr.test(l)){out.push({t:'hr'});i++;continue}
      // setext
      if(i+1<lines.length&&/^ {0,3}(=+|-+)\s*$/.test(lines[i+1])&&!reList.test(l)&&!reQuote.test(l)&&!/^\s*\|/.test(l)){
        out.push({t:'h',n:lines[i+1].trim()[0]==='='?1:2,text:l.trim()});i+=2;continue;
      }
      // footnote def
      m=l.match(/^\[\^([^\]\s]+)\]:\s*(.*)$/);
      if(m){
        const buf=[m[2]];i++;
        while(i<lines.length&&(/^( {2,}|\t)\S/.test(lines[i])||(isBlank(lines[i])&&/^( {2,}|\t)\S/.test(lines[i+1]||''))))buf.push(lines[i++].trim());
        ctx.fn.defs[m[1]]=buf.join(' ').trim();continue;
      }
      // reference def
      m=l.match(/^ {0,3}\[([^\]^][^\]]*)\]:\s*<?(\S+?)>?(?:\s+["'(](.*)["')])?\s*$/);
      if(m){ctx.refs[m[1].toLowerCase()]={u:m[2],t:m[3]};i++;continue}
      // table
      if(i+1<lines.length&&l.includes('|')&&reTblSep.test(lines[i+1])&&lines[i+1].includes('-')){
        const head=splitRow(l),sep=splitRow(lines[i+1]);
        if(head.length===sep.length||sep.length>=1){
          const al=sep.map(c=>/^:-+:$/.test(c)?'center':/^-+:$/.test(c)?'right':/^:-+$/.test(c)?'left':'');
          i+=2;const rows=[];
          while(i<lines.length&&!isBlank(lines[i])&&lines[i].includes('|')){rows.push(splitRow(lines[i]));i++}
          out.push({t:'table',head,al,rows});continue;
        }
      }
      // blockquote
      if(reQuote.test(l)){
        const buf=[];
        while(i<lines.length&&(reQuote.test(lines[i])||(!isBlank(lines[i])&&buf.length&&!reFence.test(lines[i])&&!reAtx.test(lines[i])&&!reList.test(lines[i])&&!reHr.test(lines[i])))){
          buf.push(lines[i].replace(reQuote,''));i++;
        }
        out.push({t:'quote',kids:parseBlocks(buf,ctx)});continue;
      }
      // list
      m=l.match(reList);
      if(m&&!reHr.test(l)){
        const base=m[1].replace(/\t/g,'    ').length,ordered=/\d/.test(m[2][0]),start=ordered?parseInt(m[2],10):1;
        const items=[];
        while(i<lines.length){
          const mm=lines[i].match(reList);
          if(!mm||reHr.test(lines[i]))break;
          const ind=mm[1].replace(/\t/g,'    ').length;
          if(ind>base+1||ind<base-1&&false)break;
          if(ind<base)break;
          if((/\d/.test(mm[2][0]))!==ordered&&ind<=base+1)break;
          const contentCol=ind+mm[2].length+1,buf=[mm[3]];i++;
          let loose=false;
          while(i<lines.length){
            const ln=lines[i];
            if(isBlank(ln)){
              let j=i;while(j<lines.length&&isBlank(lines[j]))j++;
              if(j<lines.length&&(lines[j].replace(/\t/g,'    ').search(/\S/)>=contentCol||(lines[j].replace(/\t/g,'    ').search(/\S/)>ind&&!reList.test(lines[j])))){loose=true;for(let k=i;k<j;k++)buf.push('');i=j;continue}
              break;
            }
            const li=ln.replace(/\t/g,'    ').search(/\S/);
            if(li>=contentCol||(li>ind)){buf.push(ln.replace(/\t/g,'    ').slice(Math.min(li,contentCol)));i++;continue}
            if(li>ind&&!reList.test(ln)){buf.push(ln.trim());i++;continue}
            if(li<=ind&&!reList.test(ln)&&!reFence.test(ln)&&!reAtx.test(ln)&&!reQuote.test(ln)&&!reHr.test(ln)&&buf.length&&!isBlank(buf[buf.length-1])){buf.push(ln.trim());i++;continue}
            break;
          }
          // task list
          let task=null,first=buf[0];
          const tm=first.match(/^\[([ xX])\]\s+(.*)$/);
          if(tm){task=tm[1]!==' ';buf[0]=tm[2]}
          items.push({kids:parseBlocks(buf,ctx),task,loose});
        }
        out.push({t:'list',ordered,start,items,loose:items.some(x=>x.loose)});continue;
      }
      // html block
      if(reHtmlBlock.test(l)){
        const buf=[];
        while(i<lines.length&&!isBlank(lines[i]))buf.push(lines[i++]);
        out.push({t:'html',text:buf.join('\n')});continue;
      }
      // paragraph
      const buf=[l];i++;
      while(i<lines.length&&!isBlank(lines[i])&&!reFence.test(lines[i])&&!reAtx.test(lines[i])&&!reHr.test(lines[i])&&!reQuote.test(lines[i])&&!(reList.test(lines[i])&&!/^\s{2,}/.test(lines[i]))&&!(i+1<lines.length&&lines[i].includes('|')&&reTblSep.test(lines[i+1]))&&!(i+1<lines.length&&/^ {0,3}(=+|-+)\s*$/.test(lines[i+1]))){buf.push(lines[i++])}
      out.push({t:'p',text:buf.map(x=>x.replace(/^\s+/,'')).join('\n')});
    }
    return out;
  }

  /* ---------- Sanitize raw HTML blocks ---------- */
  function cleanHtml(h){
    return h.replace(/<\s*(script|style|iframe|object|embed|link|meta|form|input|button|textarea|select)\b[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi,'')
            .replace(/<(script|style|iframe|object|embed|link|meta|form|input|button|textarea|select)\b[^>]*>/gi,'')
            .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'')
            .replace(/\s(href|src)\s*=\s*("|')\s*(javascript|vbscript|data:text)[^"']*\2/gi,' $1="#"');
  }

  /* ---------- Parse (document model) ---------- */
  function parse(src){
    src=String(src||'').replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'');
    let front=null;
    const fm=src.match(/^---\n([\s\S]*?)\n---\n?/);
    if(fm){
      front={};fm[1].split('\n').forEach(l=>{const m=l.match(/^([\w-]+):\s*(.*)$/);if(m)front[m[1].toLowerCase()]=m[2].replace(/^["']|["']$/g,'')});
      src=src.slice(fm[0].length);
    }
    const ctx={refs:{},fn:{defs:{},order:[]}};
    const blocks=parseBlocks(src.split('\n'),ctx);
    return {blocks,ctx,front};
  }

  /* ---------- Render tokens → HTML ---------- */
  function render(doc,opt){
    opt=opt||{};
    const {ctx}=doc,toc=[],ids={};
    ctx.img=opt.img;ctx.dir=opt.dir||'rtl';
    const uniq=base=>{let id=base,n=1;while(ids[id])id=base+'-'+(++n);ids[id]=1;return id};
    const rb=(bl,tight)=>bl.map(b=>rt(b,tight)).join('\n');
    function rt(b,tight){
      switch(b.t){
        case 'h':{
          const h=inline(b.text,ctx),id=uniq(slugify(plainText(h))),d=ctx.dir;
          toc.push({n:b.n,id,text:plainText(h)});
          return `<h${b.n} id="${escA(id)}" dir="${d}"><a class="anc" href="#${escA(id)}" aria-hidden="true">#</a>${h}</h${b.n}>`;
        }
        case 'p':{
          const h=inline(b.text,ctx);
          if(tight)return h;
          // standalone image => figure
          const fm=h.match(/^<img [^>]*>$/);
          if(fm){const al=(fm[0].match(/alt="([^"]*)"/)||[])[1];return `<figure>${h}${al?`<figcaption>${al}</figcaption>`:''}</figure>`}
          return `<p dir="${bdir(b.text,ctx.dir)}">${h}</p>`;
        }
        case 'hr':return '<hr>';
        case 'code':{
          const lang=(b.lang||'').toLowerCase();
          if(lang==='mermaid')return `<pre class="code" dir="ltr"><code>${esc(b.text)}</code></pre>`;
          const ln=b.text.split('\n').length;
          return `<div class="cb"><div class="cbh"><span class="cbl">${esc(lang||'code')}</span><button type="button" class="cp" data-cp>نسخ</button></div><pre dir="ltr" class="code${ln>1?' ml':''}"><code>${hlCode(b.text,lang)}</code></pre></div>`;
        }
        case 'quote':{
          const inner=b.kids;
          // GitHub-style alerts
          if(inner.length&&inner[0].t==='p'){
            const am=inner[0].text.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*\n?([\s\S]*)$/i);
            if(am){
              const k=am[1].toLowerCase(),lab={note:'ملاحظة',tip:'نصيحة',important:'مهم',warning:'تحذير',caution:'احذر'}[k];
              const rest=am[2].trim()?[{t:'p',text:am[2]}].concat(inner.slice(1)):inner.slice(1);
              return `<div class="alert ${k}"><div class="at">${lab}</div>${rb(rest)}</div>`;
            }
          }
          return `<blockquote>${rb(inner)}</blockquote>`;
        }
        case 'list':{
          const tag=b.ordered?'ol':'ul',st=b.ordered&&b.start!==1?` start="${b.start}"`:'';
          const hasTask=b.items.some(x=>x.task!==null);
          return `<${tag}${st}${hasTask?' class="tasks"':''}>`+b.items.map(it=>{
            const tight=!b.loose&&it.kids.length&&it.kids.every(k=>k.t==='p'||k.t==='list'||k.t==='code'||k.t==='quote'||k.t==='html'||k.t==='table'||k.t==='h'||k.t==='hr');
            let body=it.kids.map(k=>(k.t==='p'&&!b.loose)?`<span class="li-t" dir="${bdir(k.text,ctx.dir)}">${inline(k.text,ctx)}</span>`:rt(k,false)).join('');
            if(it.task!==null)body=`<input type="checkbox" disabled${it.task?' checked':''}> `+body;
            return `<li${it.task!==null?' class="task'+(it.task?' done':'')+'"':''}>${body}</li>`;
          }).join('')+`</${tag}>`;
        }
        case 'table':{
          const cell=(c,a,th)=>`<${th?'th':'td'}${a?` style="text-align:${a}"`:''} dir="${bdir(c,ctx.dir)}">${inline(c,ctx)}</${th?'th':'td'}>`;
          return `<div class="tw"><table><thead><tr>${b.head.map((c,i)=>cell(c,b.al[i],1)).join('')}</tr></thead><tbody>${b.rows.map(r=>'<tr>'+b.head.map((_,i)=>cell(r[i]||'',b.al[i],0)).join('')+'</tr>').join('')}</tbody></table></div>`;
        }
        case 'html':return `<div class="raw">${cleanHtml(b.text)}</div>`;
      }
      return '';
    }
    let body=rb(doc.blocks);
    if(ctx.fn.order.length){
      body+='<hr class="fnhr"><section class="footnotes"><ol>'+ctx.fn.order.map(id=>`<li id="fn-${escA(id)}">${inline(ctx.fn.defs[id],ctx)} <a class="fnback" href="#fnr-${escA(id)}">↩</a></li>`).join('')+'</ol></section>';
    }
    return {html:body,toc};
  }

  /* اتجاه المستند العام: الأغلبية في أول 3000 حرف */
  function docDir(src){
    const t=String(src).slice(0,3000).replace(/```[\s\S]*?```|`[^`]*`|https?:\/\/\S+/g,'');
    let r=0,l=0;for(const c of t){if(RTL_RE.test(c))r++;else if(LTR_RE.test(c))l++}
    return r>=l*.35&&r>0?'rtl':'ltr';
  }

  /* ---------- Stats ---------- */
  function stats(src){
    const words=(String(src).replace(/```[\s\S]*?```/g,' ').match(/[\u0600-\u06FF\w]+/g)||[]).length;
    return {words,min:Math.max(1,Math.round(words/200))};
  }

  /* ---------- Viewer page CSS ---------- */
  const CSS=`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:root{--fs:17px;--bg:#fff;--bg2:#f6f7fa;--fg:#16191f;--mu:#667085;--bd:#e4e7ec;--ac:#1d4ed8;--acs:rgba(29,78,216,.09);--code:#0f172a;--codefg:#e2e8f0;--mark:#fff3a3;--hd:#0b1120;--bar:rgba(255,255,255,.88);--c:#7b8799;--s:#86efac;--k:#ff9a92;--n:#8cc8ff;--f:#d8b4fe;--a:#ffb877;color-scheme:light}
[data-th=dark]{--bg:#0b0d13;--bg2:#12151d;--fg:#e6e9f0;--mu:#8e98ab;--bd:#242a38;--ac:#7aa7ff;--acs:rgba(122,167,255,.13);--code:#06080d;--codefg:#dde3ee;--mark:#5c4b00;--hd:#fff;--bar:rgba(11,13,19,.88);color-scheme:dark}
[data-th=sepia]{--bg:#f4ecd8;--bg2:#ece2c9;--fg:#3b3226;--mu:#7a6c55;--bd:#dccfae;--ac:#8a4b12;--acs:rgba(138,75,18,.1);--code:#2b2419;--codefg:#f0e6cf;--mark:#f6d66a;--hd:#2a2218;--bar:rgba(244,236,216,.9)}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:var(--fs)/1.85 "IBM Plex Sans Arabic",-apple-system,"SF Pro Text","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:hidden}
[data-ff=serif] body{font-family:"Noto Naskh Arabic","Geeza Pro","Times New Roman",Georgia,serif}
#bar{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:6px;padding:8px 10px;background:var(--bar);-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);border-bottom:.5px solid var(--bd);direction:ltr}
#bar .tt{flex:1;min-width:0;font:600 14px/1.2 inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;color:var(--hd);direction:auto;unicode-bidi:plaintext}
#bar button{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:11px;color:var(--fg);cursor:pointer}
#bar button:active{background:var(--acs)}
#bar svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#prog{position:absolute;left:0;bottom:-.5px;height:2px;width:0;background:var(--ac);transition:width .1s}
main{max-width:820px;margin:0 auto;padding:26px 20px 120px}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px;color:var(--mu);font-size:.78em;direction:rtl}
.meta span{background:var(--bg2);border:.5px solid var(--bd);padding:3px 10px;border-radius:99px}
h1,h2,h3,h4,h5,h6{color:var(--hd);line-height:1.35;font-weight:700;margin:1.7em 0 .55em;position:relative;scroll-margin-top:70px}
h1{font-size:1.85em;letter-spacing:-.01em;margin-top:.5em;padding-bottom:.35em;border-bottom:1px solid var(--bd)}
h2{font-size:1.45em;padding-bottom:.3em;border-bottom:.5px solid var(--bd)}
h3{font-size:1.2em;color:var(--ac)}h4{font-size:1.05em}h5,h6{font-size:.95em;color:var(--mu)}
h2:not(:first-child){margin-top:2.3em}
.anc{position:absolute;inset-inline-start:-1.1em;color:var(--mu);opacity:0;text-decoration:none;font-weight:400;padding:0 .2em}
h1:hover .anc,h2:hover .anc,h3:hover .anc,h4:hover .anc{opacity:.55}
p{margin:.85em 0}
a{color:var(--ac);text-decoration:none;border-bottom:1px solid transparent;word-break:break-word;overflow-wrap:anywhere}
a:active{border-bottom-color:currentColor}
strong{font-weight:700;color:var(--hd)}
mark{background:var(--mark);color:inherit;border-radius:3px;padding:0 2px}
.hit{background:var(--mark);color:inherit;border-radius:3px}.hit.cur{outline:2px solid var(--ac);background:var(--mark)}
img{max-width:100%;height:auto;border-radius:10px;display:block;margin:0 auto}
figure{margin:1.2em 0;text-align:center}figcaption{color:var(--mu);font-size:.82em;margin-top:.5em}
hr{border:0;height:1px;background:var(--bd);margin:2.2em 0}
ul,ol{padding-inline-start:1.6em;margin:.7em 0}
li{margin:.32em 0}li>ul,li>ol{margin:.2em 0}
li::marker{color:var(--ac);font-weight:600}
.li-t{display:inline}
ul.tasks{list-style:none;padding-inline-start:.3em}
li.task{display:flex;gap:.55em;align-items:flex-start}
li.task input{margin:.55em 0 0;accent-color:var(--ac);width:1.05em;height:1.05em;flex:none}
li.task.done>.li-t{color:var(--mu);text-decoration:line-through}
blockquote{margin:1.1em 0;padding:.2em 1em;border-inline-start:4px solid var(--ac);background:var(--acs);border-radius:0 10px 10px 0;color:var(--fg)}
[dir=rtl] blockquote,body[dir=rtl] blockquote{border-radius:10px 0 0 10px}
blockquote p{margin:.55em 0}
.alert{margin:1.1em 0;padding:.7em 1em;border-radius:12px;border:.5px solid var(--bd);border-inline-start:4px solid var(--ac);background:var(--bg2)}
.alert .at{font-weight:700;font-size:.85em;margin-bottom:.2em;color:var(--ac)}
.alert.warning,.alert.caution{border-inline-start-color:#e11d48}.alert.warning .at,.alert.caution .at{color:#e11d48}
.alert.tip{border-inline-start-color:#16a34a}.alert.tip .at{color:#16a34a}
code{font:500 .86em/1.5 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;background:var(--acs);color:var(--ac);padding:.12em .42em;border-radius:6px;direction:ltr;unicode-bidi:isolate;word-break:break-word;overflow-wrap:anywhere}
.cb{margin:1.1em 0;border-radius:14px;overflow:hidden;background:var(--code);direction:ltr;border:.5px solid rgba(255,255,255,.08)}
.cbh{display:flex;justify-content:space-between;align-items:center;padding:6px 8px 6px 14px;background:rgba(255,255,255,.05);font:600 11px/1 "JetBrains Mono",ui-monospace,monospace;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em}
.cp{all:unset;cursor:pointer;font:600 12px/1 inherit;color:#cbd5e1;padding:8px 12px;border-radius:8px;text-transform:none;letter-spacing:0;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif}
.cp:active{background:rgba(255,255,255,.12)}.cp.ok{color:#86efac}
pre.code{margin:0;padding:12px 16px 14px;overflow-x:auto;-webkit-overflow-scrolling:touch;color:var(--codefg);font:400 13.5px/1.65 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;tab-size:2;white-space:pre}
pre.code code{background:none;color:inherit;padding:0;font:inherit;word-break:normal;overflow-wrap:normal}
.code i{font-style:normal}.code .c{color:var(--c)}.code .s{color:var(--s)}.code .k{color:var(--k)}.code .n{color:var(--n)}.code .f{color:var(--f)}.code .a{color:var(--a)}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:1.2em 0;border:.5px solid var(--bd);border-radius:12px}
table{border-collapse:collapse;width:100%;font-size:.9em;line-height:1.6;min-width:max-content}
th,td{padding:.6em .85em;border-bottom:.5px solid var(--bd);vertical-align:top}
th{background:var(--bg2);font-weight:700;color:var(--hd);white-space:nowrap;text-align:start}
tr:last-child td{border-bottom:0}tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--bg2) 55%,transparent)}
.raw{margin:1em 0}.raw details{background:var(--bg2);border:.5px solid var(--bd);border-radius:12px;padding:.5em 1em}
.footnotes{font-size:.86em;color:var(--mu)}.fnref a{padding:0 2px}
kbd{font:600 .8em ui-monospace,Menlo,monospace;padding:.1em .45em;border-radius:6px;border:.5px solid var(--bd);border-bottom-width:2px;background:var(--bg2)}
/* panels */
#scrim{position:fixed;inset:0;background:rgba(0,0,0,.42);opacity:0;pointer-events:none;transition:opacity .2s;z-index:30}
body.sd #scrim,body.ss #scrim{opacity:1;pointer-events:auto}
#toc{position:fixed;top:0;bottom:0;inset-inline-start:0;width:min(86vw,340px);background:var(--bg);border-inline-end:.5px solid var(--bd);z-index:40;transform:translateX(-105%);transition:transform .25s cubic-bezier(.16,1,.3,1);display:flex;flex-direction:column;direction:rtl;box-shadow:0 0 40px rgba(0,0,0,.25)}
[dir=ltr] #toc{direction:ltr}
[dir=rtl] #toc{transform:translateX(105%)}
body.sd #toc,[dir=rtl] body.sd #toc,body.sd[data-x] #toc{transform:none}
html[dir=rtl] body.sd #toc{transform:none}
#toc h4{margin:0;padding:16px 16px 8px;font-size:1em;color:var(--hd)}
#toc input{margin:4px 14px 8px;padding:10px 12px;border-radius:10px;border:.5px solid var(--bd);background:var(--bg2);color:var(--fg);font:15px inherit;outline:0}
#tl{overflow:auto;-webkit-overflow-scrolling:touch;padding:0 6px 30px;flex:1}
#tl a{display:block;padding:8px 12px;border-radius:9px;color:var(--fg);font-size:.86em;line-height:1.5;border:0}
#tl a:active,#tl a.on{background:var(--acs);color:var(--ac)}
#tl a.l1{font-weight:700;margin-top:6px}#tl a.l2{font-weight:600}#tl a.l3{padding-inline-start:26px;color:var(--mu)}#tl a.l4{padding-inline-start:40px;color:var(--mu)}
#sb{position:fixed;top:calc(52px);left:8px;right:8px;z-index:25;display:none;align-items:center;gap:6px;padding:8px;background:var(--bar);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:.5px solid var(--bd);border-radius:14px;direction:ltr;box-shadow:0 10px 30px rgba(0,0,0,.18)}
body.sf #sb{display:flex}
#sb input{flex:1;min-width:0;padding:9px 11px;border-radius:10px;border:.5px solid var(--bd);background:var(--bg2);color:var(--fg);font:16px inherit;outline:0;direction:auto}
#sb button{all:unset;box-sizing:border-box;min-width:38px;height:38px;display:grid;place-items:center;border-radius:10px;cursor:pointer;color:var(--fg);font:600 15px system-ui}
#sb button:active{background:var(--acs)}#sb .cnt{font:600 12px system-ui;color:var(--mu);min-width:44px;text-align:center}
#st{position:fixed;bottom:0;left:0;right:0;z-index:35;background:var(--bg);border-top:.5px solid var(--bd);border-radius:20px 20px 0 0;padding:14px 18px 26px;transform:translateY(105%);transition:transform .25s cubic-bezier(.16,1,.3,1);box-shadow:0 -12px 40px rgba(0,0,0,.2);direction:rtl}
body.ss #st{transform:none}
#st .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;font-size:.9em}
#st .seg{display:flex;gap:6px}
#st .seg button{all:unset;box-sizing:border-box;cursor:pointer;padding:9px 14px;border-radius:10px;border:.5px solid var(--bd);background:var(--bg2);color:var(--fg);font:600 13px "IBM Plex Sans Arabic",system-ui,sans-serif;min-width:44px;text-align:center}
#st .seg button.on{background:var(--ac);color:#fff;border-color:var(--ac)}
#st .ex{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
#st .ex button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-width:92px;text-align:center;padding:12px 10px;border-radius:12px;background:var(--acs);color:var(--ac);font:700 13px "IBM Plex Sans Arabic",system-ui,sans-serif}
#st .ex button:active{opacity:.7}
#top{position:fixed;bottom:18px;inset-inline-end:16px;z-index:15;width:44px;height:44px;border-radius:50%;background:var(--ac);color:#fff;display:grid;place-items:center;border:0;box-shadow:0 6px 18px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s;cursor:pointer;font-size:20px;line-height:1}
#top.on{opacity:.95;pointer-events:auto}
.empty{text-align:center;color:var(--mu);padding:60px 0}
@media (min-width:900px){main{padding-top:40px}}
@media print{
  :root,[data-th]{--bg:#fff;--bg2:#f6f7fa;--fg:#111;--mu:#555;--bd:#ccc;--ac:#1d4ed8;--acs:#eef2ff;--hd:#000;--code:#f3f4f6;--codefg:#111;--c:#6b7280;--s:#166534;--k:#b91c1c;--n:#1d4ed8;--f:#7c3aed;--a:#b45309}
  @page{size:A4;margin:16mm 14mm 18mm}
  body{font-size:11.5pt;line-height:1.7;background:#fff;color:#111}
  #bar,#toc,#sb,#st,#scrim,#top,.cp,.anc,.cbh{display:none!important}
  main{max-width:none;padding:0}
  h1,h2,h3,h4{break-after:avoid;page-break-after:avoid}
  h2:not(:first-child){break-before:auto}
  pre.code,table,figure,blockquote,.alert{break-inside:avoid;page-break-inside:avoid}
  p,li{orphans:3;widows:3}
  html,body{background:#fff!important;color-scheme:light!important}
  .tw{overflow:visible;border-radius:0}table{min-width:0;font-size:9.5pt}
  .cb{background:#f3f4f6;border:.5px solid #d1d5db}
  pre.code{white-space:pre-wrap;word-break:break-all;font-size:9.5pt;color:#111}
  a{color:#1d4ed8;border:0}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`;

  /* ---------- Viewer page script (runs inside preview iframe) ---------- */
  const JS=`(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const P=Object.assign({},window.__P||{});
const save=()=>{try{localStorage.setItem('wsmdp',JSON.stringify(P))}catch(e){}try{parent.postMessage({ws:'mdx',pref:P},'*')}catch(e){}};
try{if(!window.__P){Object.assign(P,JSON.parse(localStorage.getItem('wsmdp')||'{}'))}}catch(e){}
const set=(k,v)=>{P[k]=v;save()};
const root=document.documentElement;
function applyP(){
  root.dataset.th=P.th||document.body.dataset.dth||'light';
  root.dataset.ff=P.ff||'sans';
  root.style.setProperty('--fs',(P.fs||17)+'px');
  $$('#st [data-th]').forEach(b=>b.classList.toggle('on',b.dataset.th===root.dataset.th));
  $$('#st [data-ff]').forEach(b=>b.classList.toggle('on',b.dataset.ff===root.dataset.ff));
  const m=document.querySelector('meta[name=theme-color]');
}
applyP();
const send=(o)=>{try{parent.postMessage(Object.assign({ws:'mdx'},o),'*')}catch(e){}};
const bg=()=>send({ws:'bg',c:getComputedStyle(document.body).backgroundColor});
bg();
const toggle=c=>{const on=!document.body.classList.contains(c);document.body.classList.remove('sd','ss','sf');if(on)document.body.classList.add(c);return on};
$('#bT').onclick=()=>{toggle('sd')};
$('#bF').onclick=()=>{if(toggle('sf'))setTimeout(()=>$('#si').focus(),50);else clearHits()};
$('#bA').onclick=()=>{toggle('ss')};
$('#scrim').onclick=()=>document.body.classList.remove('sd','ss');
$$('#st [data-th]').forEach(b=>b.onclick=()=>{set('th',b.dataset.th);applyP();setTimeout(bg,30)});
$$('#st [data-ff]').forEach(b=>b.onclick=()=>{set('ff',b.dataset.ff);applyP()});
$('#fp').onclick=()=>{set('fs',Math.min(26,(P.fs||17)+1));applyP()};
$('#fm').onclick=()=>{set('fs',Math.max(12,(P.fs||17)-1));applyP()};
$$('#st [data-ex]').forEach(b=>b.onclick=()=>{document.body.classList.remove('ss');send({ex:b.dataset.ex})});
if($('#bX'))$('#bX').onclick=()=>send({ex:'menu'});
/* TOC */
$('#tl').addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();document.body.classList.remove('sd');const t=document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));if(t)setTimeout(()=>t.scrollIntoView({behavior:'smooth',block:'start'}),120)});
$('#tq').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();$$('#tl a').forEach(a=>a.style.display=!q||a.textContent.toLowerCase().includes(q)?'':'none')});
/* روابط لملفات أخرى داخل المشروع */
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||a.closest('#tl'))return;const h=a.getAttribute('href');if(/^(https?:|mailto:|tel:|#)/i.test(h))return;e.preventDefault();send({open:h})});
/* anchors & footnotes (same-page) */
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(a&&!a.closest('#tl')){e.preventDefault();const id=decodeURIComponent(a.getAttribute('href').slice(1)),t=document.getElementById(id);if(t)t.scrollIntoView({behavior:'smooth',block:'start'})}
  const c=e.target.closest('[data-cp]');
  if(c){const code=c.closest('.cb').querySelector('code').innerText;
    const done=()=>{c.textContent='تم النسخ ✓';c.classList.add('ok');setTimeout(()=>{c.textContent='نسخ';c.classList.remove('ok')},1500)};
    (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(code):Promise.reject()).then(done).catch(()=>{const t=document.createElement('textarea');t.value=code;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();try{document.execCommand('copy');done()}catch(_){send({copy:code})}t.remove()})}
});
/* progress + back-to-top + active toc */
const heads=$$('main h1[id],main h2[id],main h3[id]'),links=new Map($$('#tl a').map(a=>[decodeURIComponent(a.getAttribute('href').slice(1)),a]));
let tk=0;
function onScroll(){
  const h=document.documentElement,sc=h.scrollTop||document.body.scrollTop,max=h.scrollHeight-h.clientHeight;
  $('#prog').style.width=(max>0?sc/max*100:0)+'%';
  $('#top').classList.toggle('on',sc>600);
  if(document.body.classList.contains('sd'))return;
  let cur=null;for(const x of heads){if(x.getBoundingClientRect().top<90)cur=x;else break}
  const l=cur&&links.get(cur.id);
  if(l&&!l.classList.contains('on')){$$('#tl a.on').forEach(a=>a.classList.remove('on'));l.classList.add('on')}
}
addEventListener('scroll',()=>{if(!tk)tk=requestAnimationFrame(()=>{tk=0;onScroll()})},{passive:true});onScroll();
$('#top').onclick=()=>scrollTo({top:0,behavior:'smooth'});
document.body.addEventListener('click',e=>{if(document.body.classList.contains('sd')&&!e.target.closest('#toc,#bT'))document.body.classList.remove('sd')});
/* search */
let hits=[],ci=-1;
function clearHits(){$$('.hit').forEach(h=>{const p=h.parentNode;p.replaceChild(document.createTextNode(h.textContent),h);p.normalize()});hits=[];ci=-1;$('#sc').textContent=''}
function doSearch(){
  clearHits();const q=$('#si').value.trim();if(q.length<2)return;
  const ql=q.toLowerCase(),w=document.createTreeWalker($('main'),NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentNode.closest('script,style,.cbh,.anc')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}),nodes=[];
  while(w.nextNode())nodes.push(w.currentNode);
  let total=0;
  for(const n of nodes){
    const t=n.nodeValue,lo=t.toLowerCase();let i=lo.indexOf(ql);if(i<0)continue;
    const f=document.createDocumentFragment();let last=0;
    while(i>=0&&total<2000){f.append(t.slice(last,i));const s=document.createElement('span');s.className='hit';s.textContent=t.slice(i,i+q.length);f.append(s);last=i+q.length;i=lo.indexOf(ql,last);total++}
    f.append(t.slice(last));n.parentNode.replaceChild(f,n);
  }
  hits=$$('.hit');if(hits.length)go(0);else $('#sc').textContent='0';
}
function go(i){if(!hits.length)return;if(hits[ci])hits[ci].classList.remove('cur');ci=(i+hits.length)%hits.length;const h=hits[ci];h.classList.add('cur');h.scrollIntoView({block:'center',behavior:'smooth'});$('#sc').textContent=(ci+1)+'/'+hits.length}
let sT;$('#si').addEventListener('input',()=>{clearTimeout(sT);sT=setTimeout(doSearch,250)});
$('#si').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!hits.length)doSearch();else go(ci+(e.shiftKey?-1:1))}});
$('#sn').onclick=()=>go(ci+1);$('#sp').onclick=()=>go(ci-1);$('#sx').onclick=()=>{$('#si').value='';clearHits();document.body.classList.remove('sf')};
/* external messages */
addEventListener('message',e=>{const d=e.data;if(d&&d.ws==='mdcmd'){if(d.c==='print'){document.body.classList.remove('sd','ss','sf');setTimeout(()=>print(),60)}}});
if(location.hash)setTimeout(()=>{const t=document.getElementById(decodeURIComponent(location.hash.slice(1)));t&&t.scrollIntoView()},200);
})()`;

  const ICO={
    list:'<svg viewBox="0 0 24 24"><path d="M4 6.5h16M4 12h10M4 17.5h16"/></svg>',
    search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    type:'<svg viewBox="0 0 24 24"><path d="M5 7V5h14v2M12 5v14M9 19h6"/></svg>',
    out:'<svg viewBox="0 0 24 24"><path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5M5 12v6.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>'
  };

  /* ---------- Full viewer page ---------- */
  function page(src,o){
    o=o||{};
    const dir=o.dir||docDir(src);
    const doc=parse(src),r=render(doc,{img:o.img,dir}),st=stats(src);
    let title=o.title||(doc.front&&doc.front.title)||(r.toc[0]&&r.toc[0].text)||'Markdown';
    const tocHtml=r.toc.filter(x=>x.n<=4).map(x=>`<a class="l${x.n}" href="#${escA(x.id)}">${esc(x.text)}</a>`).join('');
    const dth=o.theme==='dark'?'dark':'light';
    const meta=`<div class="meta"><span>${st.words.toLocaleString('ar-EG')} كلمة</span><span>≈ ${st.min.toLocaleString('ar-EG')} د قراءة</span>${r.toc.filter(x=>x.n===2).length?`<span>${r.toc.filter(x=>x.n===2).length.toLocaleString('ar-EG')} أقسام</span>`:''}</div>`;
    const standalone=!!o.standalone;
    return `<!DOCTYPE html><html lang="${dir==='rtl'?'ar':'en'}" dir="${dir}" data-th="${dth}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><style>${CSS}</style></head><body data-dth="${dth}">
<header id="bar"><button id="bT" aria-label="الفهرس">${ICO.list}</button><button id="bF" aria-label="بحث">${ICO.search}</button><div class="tt" dir="auto">${esc(title)}</div><button id="bA" aria-label="المظهر">${ICO.type}</button>${standalone?'':`<button id="bX" aria-label="تصدير">${ICO.out}</button>`}<i id="prog"></i></header>
<div id="sb"><input id="si" type="search" placeholder="بحث في المستند…" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="cnt" id="sc"></span><button id="sp" aria-label="السابق">▲</button><button id="sn" aria-label="التالي">▼</button><button id="sx" aria-label="إغلاق">✕</button></div>
<div id="scrim"></div>
<aside id="toc"><h4>الفهرس</h4><input id="tq" type="search" placeholder="تصفية الأقسام…" autocomplete="off" spellcheck="false"><div id="tl">${tocHtml||'<div class="empty">لا توجد عناوين</div>'}</div></aside>
<div id="st"><div class="row"><span>المظهر</span><div class="seg"><button data-th="light">فاتح</button><button data-th="sepia">ورقي</button><button data-th="dark">داكن</button></div></div><div class="row"><span>الخط</span><div class="seg"><button data-ff="sans">عصري</button><button data-ff="serif">كلاسيكي</button></div></div><div class="row"><span>حجم النص</span><div class="seg"><button id="fm">A−</button><button id="fp">A+</button></div></div>${standalone?'<div class="ex"><button data-ex="print">طباعة / PDF</button></div>':'<div class="ex"><button data-ex="pdf">PDF</button><button data-ex="html">HTML</button><button data-ex="docx">Word</button></div>'}</div>
<main dir="${dir}">${meta}${r.html}</main>
<button id="top" aria-label="للأعلى">↑</button>
<script>window.__P=${o.prefs?JSON.stringify(o.prefs).replace(/</g,'\\u003c'):'null'};<\/script><script>${JS.replace(/<\/script/gi,'<\\/script')}${standalone?`
document.querySelector('[data-ex=print]').onclick=()=>{document.body.classList.remove('ss');setTimeout(()=>print(),60)};`:''}<\/script></body></html>`;
  }

  /* ---------- DOCX export ---------- */
  const X=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  function docx(src,o){
    o=o||{};
    const doc=parse(src),ctx=doc.ctx;
    const rtlDoc=(o.dir||docDir(src))==='rtl';
    let rels=[],relN=0;
    const addRel=(u)=>{const id='rId'+(100+(++relN));rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${X(u)}" TargetMode="External"/>`);return id};
    const FONT='<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial" w:eastAsia="Calibri"/>';
    const run=(t,f)=>{
      f=f||{};
      let rp='';
      if(f.code)rp+='<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:shd w:val="clear" w:color="auto" w:fill="EEF1F6"/>';
      if(f.b)rp+='<w:b/><w:bCs/>';if(f.i)rp+='<w:i/><w:iCs/>';if(f.s)rp+='<w:strike/>';
      if(f.color)rp+=`<w:color w:val="${f.color}"/>`;
      if(f.u)rp+='<w:u w:val="single"/>';
      if(f.sz)rp+=`<w:sz w:val="${f.sz}"/><w:szCs w:val="${f.sz}"/>`;
      if(f.hl)rp+='<w:highlight w:val="yellow"/>';
      if(f.rtl)rp+='<w:rtl/>';
      const parts=String(t).split('\n');
      return parts.map((p,i)=>`<w:r>${rp?`<w:rPr>${rp}</w:rPr>`:''}${i?'<w:br/>':''}<w:t xml:space="preserve">${X(p)}</w:t></w:r>`).join('');
    };
    // inline markdown → runs
    function inl(text,base,rtl){
      base=base||{};const out=[];
      const re=/(`+)([\s\S]*?[^`])\1(?!`)|\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"،؛])|\*\*\*([\s\S]+?)\*\*\*|\*\*([\s\S]+?)\*\*|~~([\s\S]+?)~~|\*([^*\n]+?)\*|(^|[\s(])_([^_\n]+?)_(?=[\s).,;:!?]|$)|!\[([^\]]*)\]\([^)]*\)/g;
      let last=0,m;
      const plain=t=>{if(t)out.push(run(t.replace(/\\([\\`*_{}\[\]()#+\-.!|~<>$])/g,'$1').replace(/<br\s*\/?>/gi,'\n'),Object.assign({rtl},base))) };
      while((m=re.exec(text))){
        plain(text.slice(last,m.index));last=m.index+m[0].length;
        if(m[2]!==undefined)out.push(run(m[2],Object.assign({},base,{code:true,color:'B42318',rtl:false})));
        else if(m[4]!==undefined){const id=addRel(m[4]);out.push(`<w:hyperlink r:id="${id}" w:history="1">${inl(m[3],Object.assign({},base,{color:'1D4ED8',u:true}),rtl).join('')}</w:hyperlink>`)}
        else if(m[5]!==undefined){const id=addRel(m[5]);out.push(`<w:hyperlink r:id="${id}" w:history="1">${run(m[5],Object.assign({},base,{color:'1D4ED8',u:true,rtl:false}))}</w:hyperlink>`)}
        else if(m[6]!==undefined)out.push(...inl(m[6],Object.assign({},base,{b:true,i:true}),rtl));
        else if(m[7]!==undefined)out.push(...inl(m[7],Object.assign({},base,{b:true}),rtl));
        else if(m[8]!==undefined)out.push(...inl(m[8],Object.assign({},base,{s:true}),rtl));
        else if(m[9]!==undefined)out.push(...inl(m[9],Object.assign({},base,{i:true}),rtl));
        else if(m[11]!==undefined){if(m[10])out.push(run(m[10],Object.assign({rtl},base)));out.push(...inl(m[11],Object.assign({},base,{i:true}),rtl))}
        else if(m[12]!==undefined)plain(m[12]?'['+m[12]+']':'');
      }
      plain(text.slice(last));return out;
    }
    const paraDir=t=>bdir(t,rtlDoc?'rtl':'ltr')==='rtl';
    const para=(text,{style,ind,num,jc,keep,rpr,shade,border,spB,spA,fdir}={})=>{
      const rtl=fdir?rtlDoc:paraDir(text);
      let pp='';
      if(style)pp+=`<w:pStyle w:val="${style}"/>`;
      if(keep)pp+='<w:keepNext/>';
      if(num)pp+=`<w:numPr><w:ilvl w:val="${num.l}"/><w:numId w:val="${num.id}"/></w:numPr>`;
      if(border)pp+=`<w:pBdr><w:${border==='quote'?(rtl?'right':'left'):'bottom'} w:val="single" w:sz="${border==='quote'?18:6}" w:space="8" w:color="${border==='quote'?'3B82F6':'D0D5DD'}"/></w:pBdr>`;
      if(shade)pp+=`<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>`;
      if(spB!=null||spA!=null)pp+=`<w:spacing${spB!=null?` w:before="${spB}"`:''}${spA!=null?` w:after="${spA}"`:''}/>`;
      if(ind)pp+=rtl?`<w:ind w:right="${ind}"/>`:`<w:ind w:left="${ind}"/>`;
      if(rtl)pp+='<w:bidi/>';
      pp+=`<w:jc w:val="${jc||'start'}"/>`;
      return {xml:`<w:p><w:pPr>${pp}</w:pPr>${inl(text,rpr,rtl).join('')}</w:p>`,rtl};
    };
    const numDefs=[];let numCounter=1;
    const newNum=(ordered,start)=>{const id=++numCounter;numDefs.push({id,ordered,start});return id};
    function blocks(bl,lvl,qd){
      const out=[];
      for(const b of bl){
        switch(b.t){
          case 'h':{
            const tx=b.text,n=Math.min(b.n,6);
            out.push(para(tx.replace(/[*_`]/g,''),{style:'Heading'+n,keep:true,fdir:true}).xml);break;
          }
          case 'p':{
            // standalone image placeholder
            out.push(para(b.text,{ind:qd?360:0,border:qd?'quote':null,spA:120}).xml);break;
          }
          case 'hr':out.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D0D5DD"/></w:pBdr></w:pPr></w:p>');break;
          case 'code':{
            const lines=b.text.split('\n');
            lines.forEach((ln,i)=>{
              out.push(`<w:p><w:pPr><w:pStyle w:val="Code"/><w:keepLines/>${i<lines.length-1?'<w:keepNext/>':''}<w:shd w:val="clear" w:color="auto" w:fill="F1F3F7"/><w:ind w:left="${qd?360:120}" w:right="120"/><w:spacing w:before="0" w:after="${i===lines.length-1?160:0}"/><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr><w:t xml:space="preserve">${X(ln||' ')}</w:t></w:r></w:p>`);
            });break;
          }
          case 'quote':out.push(...blocks(b.kids,lvl,true));break;
          case 'list':{
            const id=newNum(b.ordered,b.start);
            b.items.forEach(it=>{
              const kids=it.kids;let first=true;
              kids.forEach(k=>{
                if(k.t==='p'&&first){
                  const txt=(it.task===null?'':(it.task?'☑ ':'☐ '))+k.text;
                  out.push(para(txt,{style:'ListParagraph',num:{l:Math.min(lvl,8),id},spA:60,rpr:it.task?{}:{}}).xml);first=false;
                }else if(k.t==='list'){out.push(...blocks([k],lvl+1,qd))}
                else if(k.t==='p'){out.push(para(k.text,{ind:720+lvl*360,spA:60}).xml)}
                else out.push(...blocks([k],lvl+1,qd));
              });
              if(!kids.length)out.push(para('',{style:'ListParagraph',num:{l:Math.min(lvl,8),id}}).xml);
            });
            break;
          }
          case 'table':{
            const cols=b.head.length,w=Math.floor(9000/cols);
            const rowXml=(cells,hd)=>`<w:tr>${hd?'<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>':'<w:trPr><w:cantSplit/></w:trPr>'}${b.head.map((_,i)=>{
              const t=cells[i]||'',al=b.al[i];
              const p=para(t,{rpr:hd?{b:true,color:'FFFFFF'}:{},jc:al==='center'?'center':al==='right'?'right':al==='left'?'left':'start',spB:40,spA:40});
              return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${hd?'<w:shd w:val="clear" w:color="auto" w:fill="1E3A8A"/>':''}</w:tcPr>${p.xml}</w:tc>`;
            }).join('')}</w:tr>`;
            const anyRtl=b.head.concat(...b.rows.slice(0,3)).some(c=>dirOf(c)==='rtl');
            out.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${anyRtl?'<w:bidiVisual/>':''}<w:tblBorders><w:top w:val="single" w:sz="4" w:color="D0D5DD"/><w:left w:val="single" w:sz="4" w:color="D0D5DD"/><w:bottom w:val="single" w:sz="4" w:color="D0D5DD"/><w:right w:val="single" w:sz="4" w:color="D0D5DD"/><w:insideH w:val="single" w:sz="4" w:color="D0D5DD"/><w:insideV w:val="single" w:sz="4" w:color="D0D5DD"/></w:tblBorders><w:tblLayout w:type="autofit"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${b.head.map(()=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rowXml(b.head,true)}${b.rows.map(r=>rowXml(r,false)).join('')}</w:tbl><w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>`);
            break;
          }
          case 'html':{
            const t=b.text.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
            if(t)out.push(para(t).xml);break;
          }
        }
      }
      return out;
    }
    let body=blocks(doc.blocks,0,false);
    if(ctx.fn.order.length){
      body.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D0D5DD"/></w:pBdr></w:pPr></w:p>');
      ctx.fn.order.forEach((id,i)=>body.push(para(`${i+1}. ${ctx.fn.defs[id]}`,{rpr:{sz:19,color:'555555'}}).xml));
    }
    const ns='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const sect=`<w:sectPr><w:footerReference w:type="default" r:id="rId90"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>${rtlDoc?'<w:bidi/>':''}</w:sectPr>`;
    const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body.join('')}${sect}</w:body></w:document>`;
    const hs=(n,sz,color,before,after,border)=>`<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/>${border?'<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="D0D5DD"/></w:pBdr>':''}<w:spacing w:before="${before}" w:after="${after}"/><w:outlineLvl w:val="${n-1}"/></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr></w:style>`;
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr>${FONT}<w:sz w:val="23"/><w:szCs w:val="23"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="320" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${hs(1,40,'0B1120',360,200,true)}${hs(2,32,'0B1120',320,160,true)}${hs(3,27,'1D4ED8',260,100)}${hs(4,24,'0B1120',200,80)}${hs(5,22,'475467',160,60)}${hs(6,22,'667085',160,60)}<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:contextualSpacing/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1D4ED8"/><w:u w:val="single"/></w:rPr></w:style></w:styles>`;
    const lvl=(i,ord,start)=>{
      const left=720+i*360,hang=360,rtl=rtlDoc;
      const fmt=ord?(['decimal','lowerLetter','lowerRoman'][i%3]):'bullet';
      const txt=ord?`%${i+1}.`:['•','◦','▪'][i%3];
      return `<w:lvl w:ilvl="${i}"><w:start w:val="${ord&&i===0?start:1}"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${txt}"/><w:lvlJc w:val="${rtl?'right':'left'}"/><w:pPr><w:ind w:${rtl?'right':'left'}="${left}" w:hanging="${hang}"/></w:pPr>${ord?'':'<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:hint="default"/></w:rPr>'}</w:lvl>`;
    };
    const absN=(id,ord,start)=>`<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="hybridMultilevel"/>${Array.from({length:9},(_,i)=>lvl(i,ord,start)).join('')}</w:abstractNum>`;
    const numbering=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${ns}>${numDefs.map(n=>absN(n.id,n.ordered,n.start)).join('')}${numDefs.map(n=>`<w:num w:numId="${n.id}"><w:abstractNumId w:val="${n.id}"/></w:num>`).join('')}<w:num w:numId="1"><w:abstractNumId w:val="${numDefs.length?numDefs[0].id:2}"/></w:num></w:numbering>`;
    const footer=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${ns}><w:p><w:pPr><w:pStyle w:val="Footer"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="98A2B3"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="98A2B3"/><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="98A2B3"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="98A2B3"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="98A2B3"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
    const docRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId90" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${rels.join('')}</Relationships>`;
    const ct=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
    const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
    const title=o.title||'Document';
    const core=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(title)}</dc:title><dc:creator>Web Studio</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/,'Z')}</dcterms:created></cp:coreProperties>`;
    return {
      '[Content_Types].xml':ct,'_rels/.rels':rootRels,'docProps/core.xml':core,
      'word/document.xml':documentXml,'word/styles.xml':styles,'word/numbering.xml':numbering,'word/footer1.xml':footer,'word/_rels/document.xml.rels':docRels
    };
  }

  return {parse,render,page,docx,esc,dirOf,docDir,hlCode,inline};
})();
if(typeof module!=='undefined')module.exports=MD;
