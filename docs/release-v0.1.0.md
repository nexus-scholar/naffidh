## نَفِّذْ — أول إصدار تجريبي عام

ارسم المخطط الانسيابي أو اكتب الخوارزمية، ثم تتبّع التنفيذ خطوة بخطوة بالعربية أو الإنجليزية. لا تحتاج إلى حساب.

**للاستخدام في القسم:** نزّل `naffidh-0.1.0-portable.zip`، وفكّ الضغط، ثم افتح `index.html` في المتصفح. يعمل دون اتصال بالإنترنت.

**مثبّت ويندوز غير موقّع رقميًا.** قد يحذّر النظام من الناشر أو يمنع التثبيت. استخدم النسخة المحمولة إذا كانت سياسة جهازك تمنع تشغيل التطبيقات غير الموقّعة.

## Naffidh 0.1.0 — first public preview

Build a flowchart, edit its pseudocode, and follow the changes in memory and output as each instruction runs. Includes 13 examples, step and rewind controls, a trace table, local projects and `.flow` import/export.

| Download | Use |
| --- | --- |
| `naffidh-0.1.0-portable.zip` | **Recommended.** Extract the whole ZIP and open `index.html` in your browser. The GitHub source archives require a build. |
| `naffidh-0.1.0-windows-x64-unsigned-setup.exe` | **Unsigned Windows x64 preview.** Windows may display an unknown-publisher warning or block installation. Use the portable ZIP if your device requires signed applications. The installer may need internet for WebView2. |
| `naffidh_0.1.0.preview1-1_all.deb` | Debian/Ubuntu launcher for the bundled offline browser editor. Requires a graphical browser and `xdg-utils`. |
| `SHA256SUMS` | SHA-256 hashes of these three downloads. |

**Moving from an earlier build:** export your projects as `.flow` files before switching. The new Windows app ID and new browser paths use separate local storage. No project data is uploaded or migrated automatically.

**Preview limitations:** phone layouts were tested at simulated sizes. The Linux launcher was checked under WSL with headless Chromium. Physical phone keyboards, a full Linux desktop menu launch and installation on a clean Windows machine still need testing.

See the [bilingual guide](https://github.com/nexus-scholar/naffidh#readme) or [report an issue](https://github.com/nexus-scholar/naffidh/issues). Please leave student names and private project data out of reports.
