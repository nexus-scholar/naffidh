<p align="center"><img src="content/naffidh.svg" width="96" alt=""></p>
<h1 align="center">نَفِّذْ · Naffidh</h1>
<p align="center"><strong>ارسمها. نفّذها. تتبّعها.</strong><br>Draw it. Run it. Trace it.</p>
<p align="center">من تطوير <a href="https://mouadh.info/ar/">معاذ بخوش</a> · Created by Mouadh Bekhouche · <a href="https://mouadh.info/">Portfolio</a> · <a href="https://mouadh.info/cv/">السيرة الذاتية · CV</a></p>
<p align="center"><a href="https://naffidh.mouadh.info/">الموقع بالعربية</a> · <a href="https://naffidh.mouadh.info/en/">Website in English</a> · <a href="https://naffidh.mouadh.info/studio/">افتح الاستوديو · Open studio</a> · <a href="https://naffidh.mouadh.info/guide/">دليل الاستخدام</a> · <a href="https://naffidh.mouadh.info/en/guide/">Tutorial</a> · <a href="https://naffidh.mouadh.info/en/developers/">Integrations</a></p>
<p align="center"><a href="https://naffidh.mouadh.info/engine/">جرّب محرّك التنفيذ</a> · <a href="https://naffidh.mouadh.info/en/engine/">JavaScript engine playground</a> · <a href="https://naffidh.mouadh.info/naffidh-engine.zip">Starter ZIP</a></p>
<p align="center"><a href="https://github.com/nexus-scholar/naffidh/releases">التنزيلات · Downloads</a> · <a href="#english">English</a> · <a href="docs/DEVELOPMENT.md">Developer guide</a> · <a href="LICENSE">MIT</a></p>

<div dir="rtl">

## استوديو الخوارزميات

يساعدك **نَفِّذْ** على فهم ما يحدث في كل خطوة من الخوارزمية. ارسم مخططًا انسيابيًا أو اكتب الخوارزمية نصيًا، ثم راقب تغيّر القيم في الذاكرة وظهور النتائج على الشاشة. يعمل التطبيق دون اتصال بالإنترنت، ولا يتطلب إنشاء حساب.

### جرّب المثال الأول

1. نزّل [النسخة المحمولة](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0/naffidh-0.1.0-portable.zip)، وفكّ ضغطها في مجلد ثابت، ثم افتح `index.html` في المتصفح.
2. اختر **الأمثلة** ثم المثال الأول. اختر **معًا** لعرض المخطط والنص جنبًا إلى جنب، ثم اضغط **تنفيذ**.
3. أدخل `7` واضغط Enter ثم **خطوة**. ستجد القيمة `14` في الذاكرة، بينما تبقى شاشة الإخراج فارغة. لماذا؟
4. اضغط **خطوة** مرة أخرى لتنفيذ `WRITE(Y)`. تظهر النتيجة الآن. ارجع خطوة وقارن بين الحالتين.

**على حاسوب مشترك:** فعّل خيار «أستخدم جهازًا مشتركًا» قبل البدء، واحفظ نسخة من عملك بصيغة `.flow` قبل المغادرة.

**على أندرويد:** [نزّل ملف APK الموقّع](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0-android.1/naffidh-0.1.0-android-arm64.apk) لهواتف ARM64 بنظام أندرويد 8 أو أحدث. إذا كنت تستخدم Naffidh Preview، فاحفظ مشاريعك بصيغة `.flow` وافتحها في التطبيق الجديد قبل حذف النسخة القديمة.

**تنبيه:** مثبّت ويندوز التجريبي غير موقّع رقميًا. قد يعرض النظام تحذيرًا أو يمنع التثبيت. يمكنك استخدام النسخة المحمولة في المتصفح دون تثبيت.

</div>

![نَفِّذْ يعرض المخطط والنص والذاكرة بعد حساب قيمة Y](docs/screenshots/step-ar.png)

## English

**Naffidh** is an Arabic-first algorithm editor for students and teachers. Draw a flowchart or write pseudocode, then step through the same program in both views. The highlighted instruction, memory cells, output and trace table move together. Choose **English** on the home screen to switch languages.

### Download the public preview

| Edition | How to use it |
| --- | --- |
| [Portable ZIP](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0/naffidh-0.1.0-portable.zip) | Recommended for classrooms. Extract all files together and open `index.html` in a modern browser. No installation or internet connection needed. |
| [Android ARM64 APK](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0-android.1/naffidh-0.1.0-android-arm64.apk) | Signed preview for Android 8+ with a current System WebView. Keep Play Protect enabled. [Android installation notes and checksum](https://github.com/nexus-scholar/naffidh/releases/tag/v0.1.0-android.1). |
| [Windows x64](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0/naffidh-0.1.0-windows-x64-unsigned-setup.exe) | **Unsigned preview.** Windows may warn or block installation. Uses native file dialogs. Setup may need internet to install WebView2. |
| [Ubuntu / Debian](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0/naffidh_0.1.0.preview1-1_all.deb) | Installs an Applications menu entry that opens the bundled offline editor in your default browser. Requires `xdg-utils`. |

[Desktop and browser release](https://github.com/nexus-scholar/naffidh/releases/tag/v0.1.0) · [Desktop and browser checksums](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0/SHA256SUMS) · [Android checksum](https://github.com/nexus-scholar/naffidh/releases/download/v0.1.0-android.1/SHA256SUMS)

On a phone, tap **⋯** for **Save a copy**. If your file manager labels a `.flow` file as binary, use **Open** inside Naffidh. The original **Naffidh Preview** test app has separate storage. Export your projects there and reopen them in **Naffidh** before removing the test app.

### Try it with a class

Open **Examples → Double a number**. Select **Both**, then **Run**. Enter `7`, press Enter and step once. `Y` is now `14`, yet the output is blank. Ask the class which instruction will display the value. Step again to run `WRITE(Y)`, then use **Back** or select step 2 in the **Trace table** to revisit the assignment.

![Double at END with 14 on the output screen](docs/screenshots/output-en.png)

### Save your work

- **My Projects** lists local work. New and imported projects save automatically. Examples enter the list when edited. An unfinished draft keeps its last valid diagram.
- **Save a copy** exports a `.flow` file. Apply code edits first. Use this to move between browsers, folders, the desktop app and older installations. Naffidh reads `.flow` versions 1–4.
- **Shared computer** hides the project list and stops new local project saves. Select it before starting. It does not lock the browser profile or delete previous work. Take your exported file with you and remove downloaded copies from shared computers.

Local storage belongs to a specific profile and entry path. Clearing site data or moving the portable folder can make the list unavailable. Keep exported backups.

### Build from source

With Node.js 24 or newer:

```sh
npm ci
npm run build
```

Open `build/web/index.html`. With Chrome installed, run `npm run check` for the unit and browser suites. See the [developer guide](docs/DEVELOPMENT.md) for the TypeScript engine, Tauri desktop build, website hosting and packaging.

For the bilingual website, run `npm run build:site` and `npm run preview:site`. See [GitHub Pages setup and maintenance](docs/PAGES.md).

### License

[MIT](LICENSE) © 2026 nexus-scholar. The bundled Cairo font subsets use the [SIL Open Font License](fonts/OFL.txt). Third-party components retain their own licenses.
