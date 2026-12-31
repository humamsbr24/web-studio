# Web Studio Professional

**Web Studio Professional** — منصة محلية بالكامل (Local-First) لإدارة الملفات، تشغيل تطبيقات الويب المعزولة، تحرير الأكواد، وإدارة قواعد البيانات المتعددة (بما فيها SQLite WASM وdBase/Visual FoxPro)، تعمل كـ **PWA** (iPhone, iPad, Desktop) و**Tauri Desktop** دون خادم خلفي أو اشتراكات أو رفع ملفات للسحابة.

**Web Studio Professional** is a 100% local-first, zero-backend Universal File Manager, Isolated Web Runtime, Code Editor, and Multi-Engine Database Studio for PWA and Tauri Desktop.

---

## المعمارية والحلول المجانية (Zero-Backend / AI Studio Approach)
- **الخزن المحلي**: استخدام **OPFS (Origin Private File System)** للملفات الكبيرة و**IndexedDB (`webstudio-pro`)** للبيانات الوصفية والفهارس فقط، مع ترحيل تلقائي آمن لمشاريع `webstudio` القديمة (الإصدار الأصلي محفوظ في الفرع والوسم `legacy-v1`).
- **العمل دون إنترنت (Offline-First)**: تضمين الخطوط محلياً عبر `@fontsource` (IBM Plex Sans Arabic, Plus Jakarta Sans, JetBrains Mono)، وتضمين `sql-wasm.wasm` محلياً، وتوليد Service Worker عبر **Google Workbox (`vite-plugin-pwa`)**.
- **العزل والأمان**: تشغيل مشاريع الويب داخل `iframe sandbox` معزول عن بيانات التطبيق، وحماية الأرشيفات من Zip Slip وZip Bomb.

## الأقسام المنفذة (13 قسماً)
1. **Dashboard**: البحث الشامل، الإجراءات السريعة، مؤشر المساحة المستخدمة، المشاريع والملفات وقواعد البيانات الأخيرة، المفضلة، واختصارات الأقسام.
2. **File Manager**: تصفح محلي، استيراد ملفات/مجلدات (`showDirectoryPicker`)، Grid/List/Details، Breadcrumb، فرز وتصفية، سحب وإفلات، وتصدير ZIP.
3. **Web App Runtime**: تشغيل HTML/CSS/JS مع دعم **ES Modules** و`fetch()` النسبي، تبديل عرض الجوال/الكمبيوتر، ملء الشاشة، وطرفية JS Console.
4. **Code Editor**: محرر **CodeMirror 6** المضمن محلياً (تعدد التبويبات، تلوين الصياغة، بحث واستبدال، طي الأكواد، Undo/Redo، حفظ تلقائي).
5. **Database Manager & Legacy VFP**:
   - **SQLite 3 (WASM)** عبر `sql.js` محلياً (قراءة وكتابة، استعلامات SQL، فحص البنية والفهارس والمفاتيح، ونسخ احتياطي).
   - **dBase / FoxPro / Visual FoxPro**: قراءة جزئية بالصفحات (`File.slice`) دون تحميل الملف كاملاً في الرام، دعم ترميز العربية `windows-1256` و`UTF-8`، إرفاق ملفات `.FPT` Memo، وفحص `.PRG` و`.FXP` و`.CDX`، وتصدير CSV/JSON.
6. **Spreadsheet Viewer**: قراءة وتحرير CSV/TSV مع دعم `windows-1256` وتصدير CSV/JSON.
7. **Document Viewer**: معاينة PDF، Markdown، TXT، JSON، XML، RTF مع الطباعة والتصدير.
8. **Media Center**: عارض صور ومشغل صوت وفيديو مع معلومات الملف والتصدير.
9. **Archive Manager**: فتح واستخراج وإنشاء ZIP بأمان مع حفظ أسماء الملفات العربية.
10. **Application Analyzer**: تحليل حزم `APK, XAPK, AAB, IPA, JAR, WASM, EXE, MSI, DMG, APP` وتصنيفها بوضوح دون ادعاء تشغيلها داخل المتصفح.
11. **Recent Files**, **Favorites**, **Settings** (داكن/فاتح، عربي RTL/إنجليزي LTR، تفعيل التخزين الدائم، ونسخ احتياطي شامل ZIP).

---

## التشغيل والبناء (Build & Run)

```bash
# تثبيت الاعتماديات
npm install

# تشغيل بيئة التطوير
npm run dev

# تشغيل الاختبارات الآلية
npm test

# بناء نسخة الإنتاج (PWA + GitHub Pages)
npm run build
```

### النشر على GitHub Pages
المستودع مزوّد بمسار عمل تلقائي [deploy-pages.yml](file:///home/antigravity/humamsbr24/web-studio/.github/workflows/deploy-pages.yml) يختبر ويبني وينشر مجلد `dist/` على GitHub Pages عند الدفع إلى `main`.

### تشغيل نسخة سطح المكتب (Tauri v2)
ملفات التهيئة موجودة في `src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `src/lib.rs` مع أمر Rust لقراءة أجزاء الملفات الكبيرة `read_file_chunk`):
```bash
npx @tauri-apps/cli dev
npx @tauri-apps/cli build
```

---

## تقرير التوافق والقيود
- **مختبر آلياً (Vitest)**: فحص مسارات الأمان وZip Slip وZip Bomb، ضغط وفك ZIP بأسماء عربية، اكتشاف ترويسة SQLite، تحليل ملفات Visual FoxPro `.DBF` الثنائية مع القراءة بالصفحات، التمييز بين `.PRG` و`.FXP`، وتصدير CSV مع UTF-8 BOM.
- **القيود المصرّح بها**:
  - لا يُشغّل التطبيق ملفات `EXE / APK / IPA / FXP` داخل المتصفح.
  - صيغ `MDB / ACCDB / DuckDB / Parquet / RAR` تتطلب محركاً أصلياً في Tauri أو محولاً خارجياً ولم يُعلن عن دعمها الكامل في PWA.
  - على iOS Safari: يُنصح بتصدير نسخة احتياطية ZIP دورياً لأن النظام قد يمسح بيانات المواقع غير المستخدمة عند امتلاء الجهاز.
