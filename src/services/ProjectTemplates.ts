import type { Language } from '../types/studio';

export interface ProjectTemplate {
  id: 'starter' | 'typescript' | 'react-tsx' | 'rtl-landing' | 'polyglot';
  badge: string;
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
    <p>مشروع سريع جاهز للتحرير والتشغيل على الآيفون.</p>
    <button id="btn">اختبر التشغيل</button>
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
  font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  background: #0A0E14;
  color: #F1F5F9;
  padding: 16px;
}
.card {
  width: 100%;
  max-width: 340px;
  background: #131A24;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 16px;
  padding: 24px;
  text-align: center;
}
button {
  margin-top: 12px;
  width: 100%;
  min-height: 44px;
  border: 0;
  border-radius: 12px;
  background: #14B8A6;
  color: #042F2E;
  font-weight: 700;
  font-size: 15px;
  cursor: pointer;
}
#out { margin-top: 12px; color: #38BDF8; font-weight: 600; }
`,
    'script.js': `let count = 0;
const btn = document.getElementById('btn');
const out = document.getElementById('out');

btn?.addEventListener('click', () => {
  count++;
  if (out) out.textContent = \`عدد التشغيلات: \${count}\`;
  console.log('Clicked count =', count);
});
`
  };
}

function getTypeScriptFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TypeScript App</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="panel">
    <h1>TypeScript Studio</h1>
    <p id="status">Compiling TS directly in Safari...</p>
    <div class="row">
      <button id="calc">Run Calculation</button>
    </div>
    <pre id="result"></pre>
  </main>
  <script type="module" src="src/main.ts"></script>
</body>
</html>
`,
    'style.css': `body {
  margin: 0;
  padding: 20px;
  background: #0A0E14;
  color: #E2E8F0;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
}
.panel {
  max-width: 350px;
  margin: 24px auto;
  background: #121822;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px;
  padding: 20px;
}
button {
  width: 100%;
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: #38BDF8;
  color: #082F49;
  font-weight: 700;
  font-size: 15px;
}
pre {
  background: #0A0E14;
  padding: 12px;
  border-radius: 10px;
  overflow-x: auto;
  color: #5EEAD4;
}
`,
    'src/math.ts': `export interface Vector2D {
  x: number;
  y: number;
}

export function magnitude(v: Vector2D): number {
  return Math.hypot(v.x, v.y);
}
`,
    'src/main.ts': `import { magnitude, type Vector2D } from './math';

const status = document.getElementById('status');
const result = document.getElementById('result');
const btn = document.getElementById('calc');

if (status) status.textContent = 'TypeScript ESM Ready';

let step = 1;
btn?.addEventListener('click', () => {
  const vec: Vector2D = { x: step * 3, y: step * 4 };
  const len = magnitude(vec);
  step++;
  if (result) result.textContent = JSON.stringify({ vec, magnitude: len }, null, 2);
  console.log('TS Result:', vec, '-> len =', len);
});
`
  };
}

function getReactTsxFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>React TSX App</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="src/App.tsx"></script>
</body>
</html>
`,
    'style.css': `body {
  margin: 0;
  padding: 20px;
  background: #0A0E14;
  color: #F8FAFC;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
}
.box {
  max-width: 350px;
  margin: 24px auto;
  background: #131B26;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 16px;
  padding: 20px;
}
button {
  min-height: 44px;
  padding: 0 18px;
  border: 0;
  border-radius: 10px;
  background: #14B8A6;
  color: #042F2E;
  font-weight: 700;
  font-size: 15px;
}
`,
    'src/App.tsx': `import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [count, setCount] = useState<number>(0);

  return (
    <main className="box">
      <h2>React TSX on iPhone</h2>
      <p>Counter: {count}</p>
      <button onClick={() => setCount((c) => c + 1)}>Increment +1</button>
    </main>
  );
}

const el = document.getElementById('root');
if (el) createRoot(el).render(<App />);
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
  <title>تطبيق عربي متجاوب</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <header class="nav">
    <strong>استوديو</strong>
    <a href="#features">المميزات</a>
  </header>
  <section class="hero">
    <h1>أطلق تطبيقك بسرعة من جوالك</h1>
    <p>واجهة عربية RTL متجاوبة بالكامل مع شاشة الآيفون.</p>
    <button id="cta">ابدأ التجربة</button>
  </section>
  <section id="features" class="grid">
    <article class="card"><h3>أداء فوري</h3><p>بدون تعقيد أو تحميل بطيء.</p></article>
    <article class="card"><h3>تصميم حديث</h3><p>مخصص للمس والشاشات الصغيرة.</p></article>
  </section>
  <script src="app.js"></script>
</body>
</html>
`,
    'style.css': `*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,sans-serif;background:#0A0E14;color:#F1F5F9;line-height:1.6}
.nav{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid rgba(255,255,255,.08)}
.nav a{color:#14B8A6;text-decoration:none;font-weight:600}
.hero{padding:40px 18px;text-align:center}
.hero h1{font-size:1.5rem;margin:0 0 10px}
.hero p{color:#94A3B8;margin:0 0 20px}
button{width:100%;max-width:260px;min-height:46px;border:0;border-radius:12px;background:#14B8A6;color:#042f2e;font-weight:700;font-size:15px}
.grid{display:grid;gap:12px;padding:0 18px 32px}
.card{background:#121822;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:16px}
`,
    'app.js': `document.getElementById('cta')?.addEventListener('click', () => {
  console.log('RTL CTA tapped');
});
`
  };
}

function getPolyglotFiles(): Record<string, string> {
  return {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Multi-Language Workspace</title>
  <style>
    body { margin: 0; padding: 20px; background: #0A0E14; color: #E2E8F0; font-family: -apple-system, sans-serif; }
    .box { background: #121822; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 18px; }
    code { color: #38BDF8; }
  </style>
</head>
<body>
  <div class="box">
    <h2>Polyglot Code Workspace</h2>
    <p>Open any file in the Editor to see syntax highlighting for <code>Python</code>, <code>PHP</code>, <code>Rust</code>, <code>Go</code>, <code>C++</code>, <code>Java</code>, and <code>SQL</code>.</p>
  </div>
</body>
</html>
`,
    'main.py': `def greet(name: str) -> str:
    return f"Hello, {name} from Python!"

if __name__ == "__main__":
    for i in range(3):
        print(greet(f"Developer #{i + 1}"))
`,
    'api.php': `<?php
header('Content-Type: application/json');

$payload = [
  'status' => 'ok',
  'platform' => 'Web Studio iPhone',
  'timestamp' => time(),
];

echo json_encode($payload, JSON_PRETTY_PRINT);
`,
    'main.rs': `fn main() {
    let langs = ["TypeScript", "Python", "Rust", "Go", "C++"];
    for lang in langs {
        println!("Supported: {}", lang);
    }
}
`,
    'main.go': `package main

import "fmt"

func main() {
    fmt.Println("Hello from Go inside Web Studio!")
}
`,
    'main.cpp': `#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums = {1, 2, 3, 5, 8};
    for (int n : nums) {
        std::cout << n << " ";
    }
    return 0;
}
`,
    'schema.sql': `CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

SELECT id, name FROM projects ORDER BY created_at DESC;
`
  };
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'starter',
    badge: 'HTML / JS',
    titleAr: 'مشروع ويب أساسي',
    titleEn: 'HTML + CSS + JS',
    descAr: 'بداية سريعة وخفيفة مع ES Modules',
    descEn: 'Clean HTML, CSS & ES Modules starter',
    files: getStarterProjectFiles
  },
  {
    id: 'typescript',
    badge: 'TS',
    titleAr: 'مشروع TypeScript',
    titleEn: 'TypeScript Project',
    descAr: 'ترجمة فورية داخل المتصفح بدون خادم',
    descEn: 'Instant in-browser TypeScript compilation',
    files: getTypeScriptFiles
  },
  {
    id: 'react-tsx',
    badge: 'TSX',
    titleAr: 'تطبيق React TSX',
    titleEn: 'React TSX App',
    descAr: 'مكوّنات JSX/TSX حديثة وتشغيل مباشر',
    descEn: 'Modern TSX components with live execution',
    files: getReactTsxFiles
  },
  {
    id: 'rtl-landing',
    badge: 'RTL',
    titleAr: 'تطبيق عربي RTL',
    titleEn: 'Arabic RTL Mobile App',
    descAr: 'تصميم عربي متجاوب لشاشة الآيفون',
    descEn: 'Responsive RTL layout tuned for iPhone',
    files: getRtlLandingFiles
  },
  {
    id: 'polyglot',
    badge: 'MULTI',
    titleAr: 'مساحة لغات متعددة',
    titleEn: 'Polyglot Code Pack',
    descAr: 'ملفات Python وPHP وRust وGo وC++ وSQL',
    descEn: 'Python, PHP, Rust, Go, C++ & SQL files',
    files: getPolyglotFiles
  }
];

export function getTemplateTitle(template: ProjectTemplate, lang: Language): string {
  return lang === 'ar' ? template.titleAr : template.titleEn;
}
