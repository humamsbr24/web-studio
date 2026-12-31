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
