import {icon} from './icons.mjs';

export function developers({t,repo,home,root,studio,escape}){
  const code=(label,text)=>`<div class="snippet" dir="ltr"><div>${label}<button class="copy-code">${icon('copy')}<span aria-live="polite">${t('نسخ','Copy')}</span></button></div><pre tabindex="0"><code>${escape(text)}</code></pre></div>`;
  const guide=repo+'/blob/main/docs/DEVELOPMENT.md';
  const sections=[
    ['web','رابط أو إطار مضمّن','Link or embed',`
      <p>${t('ضع رابطًا مباشرًا للاستوديو في منصّة الدروس، أو ضمّنه في صفحة واسعة باستخدام','Link directly to the hosted studio from your course, or give the editor a full-width panel using an')} <code>iframe</code>.</p>
      ${code('HTML',`<a href="https://nexus-scholar.github.io/naffidh/studio/"
   target="_blank" rel="noopener">Naffidh</a>

<iframe title="Naffidh"
  src="https://nexus-scholar.github.io/naffidh/studio/"
  style="width:100%;height:85vh;border:0"
  loading="lazy"></iframe>`)}
      <p>${t('قد يقيّد المتصفّح التخزين والتنزيلات داخل الإطار. وفّر رابطًا مستقلًا واطلب تصدير نسخة من العمل. لا توجد واجهة للتحكّم عن بُعد عبر الرسائل أو لتحميل مشروع من عنوان URL.','Browsers can restrict storage and downloads inside frames. Keep a standalone link and encourage exports. The editor has no postMessage control API or URL parameter for loading projects.')}</p>`],
    ['host','الاستضافة والعمل دون اتصال','Self-hosting & offline use',`
      <p>${t('نزّل النسخة المحمولة وفكّ ضغطها، أو ابنِ المشروع من المصدر باستخدام Node.js 24 فأحدث. ثبّت إصدارًا محدّدًا قبل دمجه.','Extract the portable ZIP or build from source with Node.js 24+. Pin the revision you integrate.')}</p>
      ${code('Shell',`git clone --branch v0.1.0-android.1 ${repo}.git
cd naffidh
npm ci
npm run build`)}
      <p>${t('انسخ محتويات <code>build/web/</code> كاملة إلى مسار ثابت مثل <code>/course/studio/</code>، أو افتح <code>index.html</code> محليًا. احتفظ بالخطوط والرخص. التحميل من الموقع يتطلّب اتصالًا.','Serve all of <code>build/web/</code> at a stable path such as <code>/course/studio/</code>, or open <code>index.html</code> locally. Keep fonts and licenses together. A hosted page needs a connection to load.')}</p>
      <p>${t('تختلف المشاريع باختلاف المتصفّح والملفّ الشخصي والأصل والمسار. لا توجد مزامنة أو حسابات. صدّر المشاريع قبل النقل، واعزل بيانات الطلاب عبر حسابات منفصلة.','Saved projects depend on the browser profile, origin and path. There is no account sync. Export before moving the site and use separate profiles to isolate student data.')}</p>
      <a href="${home}#downloads">${t('النسخ المتاحة','Offline downloads')}</a>`],
    ['engine','محرّك التنفيذ','Execution engine',`
      <p>${t('لبناء تمارين أو مصحّح تلقائي، احفظ المثال في <code>demo.mjs</code> بجذر المشروع وشغّله بالأمر <code>node demo.mjs</code>. في المتصفّح استورد الوحدة داخل <code>script type="module"</code> عبر HTTP.','For exercises or an automated checker, save this as <code>demo.mjs</code> in the repo root and run <code>node demo.mjs</code>. In a browser, import it in a module script served over HTTP.')}</p>
      ${code('JavaScript · demo.mjs',`import { parseSource, compile, run, frame } from './build/engine.js';

const source = \`ALGORITHM Double
VAR X, Y: INTEGER;
BEGIN
  READ(X);
  Y ← X * 2;
  WRITE(Y);
END\`;
const parsed = parseSource(source, 'en');
if (!parsed.ok) throw Error(parsed.message);
const result = compile(parsed.project, 'en');
if (!result.ok) throw Error(result.message);
const { program } = result;
const trace = run(program, [7]);
if (trace.status !== 'done') throw Error(trace.code);
console.log(frame(program, trace, 2).memory); // X: 7, Y: 14
console.log(frame(program, trace, trace.steps.length).output); // [14]`)}
      <p>${t('الوحدة مستقلّة عن الواجهة. انسخ <code>build/engine.js</code> مع رخصة MIT أو استخدم مدخل TypeScript. حزمة المشروع خاصّة ولا تُنشر عبر npm. استخدم <code>ar</code> للرسائل العربية.','The engine has no UI dependency. Copy <code>build/engine.js</code> with the MIT license or use the TypeScript entry point. The package is private and unpublished on npm. Pass <code>ar</code> for Arabic diagnostics.')}</p>
      <a href="${root}engine.js" download>${t('تنزيل','Download')} engine.js</a> · <a href="${root}LICENSE.txt">MIT</a> · <a href="${repo}/blob/main/src/engine.ts">TypeScript</a>`],
    ['steps','التنفيذ التفاعلي','Interactive stepping',`
      <p>${t('أضف هذا المثال إلى الملف السابق. استخدم <code>getState()</code> للفحص، ومرّر قيمة من النوع المطلوب عند انتظار الإدخال.','Append this to the previous example. Inspect <code>getState()</code> and supply a correctly typed value only when the machine is waiting.')}</p>
      ${code('JavaScript',`import { createMachine, STEP_LIMIT } from './build/engine.js';
const machine = createMachine(program);
let state = machine.getState();
if (state.status === 'waiting') state = machine.provideInput(7);
if (state.status === 'ready') state = machine.step();
console.log(state.memory.Y); // 14
state = machine.runUntilPause();
console.log(state.status, STEP_LIMIT); // done 1000`)}
      <p>${t('عالِج الحالات <code>ready</code> و<code>waiting</code> و<code>done</code> و<code>error</code> و<code>limited</code>. يتوقّف التنفيذ عند 1000 حدث. لعرض الماضي مرّر رقم الخطوة إلى <code>frame</code>؛ تغيير الإدخال يتطلّب تشغيلًا جديدًا.','Handle ready, waiting, done, error and limited. Execution is capped at 1,000 events. Replay a prefix with <code>frame(program, state, k)</code>. To change an earlier input, start a new machine.')}</p>`],
    ['files','تبادل ملفات المشاريع','Exchange .flow projects',`
      <p>${t('وفّر ملفًا للتنزيل بجانب الدرس وافتحه من داخل الاستوديو. لاستيراده برمجيًا أضف الشيفرة التالية إلى مثال المحرّك.','Offer a downloadable file beside a lesson and open it from the studio. To import programmatically, append this to the engine example.')}</p>
      ${code('JavaScript',`import { decode, encode, resolveFlow, print, fromProgram }
  from './build/engine.js';

function loadProject(text) {
  const project = decode(text);
  if (!project) throw Error('Invalid .flow file');
  const checked = compile(resolveFlow(project), 'en');
  if (!checked.ok) throw Error(checked.message);
  return print(checked.program).text;
}
const text = encode(fromProgram(program));
console.log(loadProject(text));`)}
      <p>${t('تقبل الواجهة ملفات حتى 500,000 بايت بالإصدارات 1–4. قد تكون المسوّدة صالحة كملفّ لكنّها غير مكتملة للتنفيذ. تحقّق من الحجم قبل القراءة. على أندرويد استخدم نوع المحتوى التالي مع إذن قراءة مؤقّت.','Enforce the editor’s 500,000-byte file limit before reading. Versions 1–4 are supported. A valid draft can still fail compilation. On Android use a content URI with temporary read access and the MIME type below.')}</p>
      <code>application/vnd.nexusscholar.naffidh+json</code><p><a href="${root}Double.flow" download>Double.flow</a> · <a href="${repo}/blob/main/src/editors/workspace.ts">${t('صيغة الملف','File format')}</a></p>`],
    ['native','تخصيص الواجهة والتطبيقات','UI & native builds',`
      <p>${t('لتعديل الواجهة ابدأ من <code>src/web.tsx</code> و<code>src/app.tsx</code> ومكوّنات Preact. طبقة الربط الداخلية ليست مكتبة واجهات مستقرّة. احفظ المحرّك مستقلًا واختبر الاتجاهين.','For a custom UI start at <code>src/web.tsx</code>, <code>src/app.tsx</code> and the Preact components. The internal mounting code is not a stable widget API. Keep the engine separate and test both text directions.')}</p>
      <ul><li>Windows: <code>npm run windows</code> · Tauri 2, Rust, WebView2</li>
      <li>Android: <code>npm run android:init</code> → <code>npm run android:apk</code> · JDK 17, SDK, NDK, Rust</li>
      <li>Linux: <code>python3 scripts/package-linux.py</code> · Python 3, dpkg-deb</li></ul>
      <p>${t('نفّذ أوامر كلّ منصّة في بيئتها بعد إعداد المتطلّبات. استخدم معرّفات ومفاتيح توقيع خاصّة بنسختك. احتفظ بإشعارات MIT وحقوق المكوّنات والخطوط.','Use each target’s build environment and prerequisites. Choose your own application IDs and signing keys for forks. Retain MIT, dependency and font notices.')}</p>
      <a href="${guide}">${t('متطلّبات البناء والاختبارات','Build prerequisites & tests')}</a>`],
    ['pages','النشر على GitHub Pages','GitHub Pages',`
      <p>${t('استخدم الفرع الرئيسي الحالي للموقع. اختر من إعدادات المستودع','For the entire site use the current main branch. In the repository choose')} <bdi>Settings → Pages → Source → GitHub Actions</bdi>.</p>
      ${code('Shell · main',`npm ci
npm run build:site
npm run test:site
npm run preview:site`)}
      <p>${t('عاين الموقع على','Preview at')} <code>http://127.0.0.1:8080/naffidh/</code>. ${t('ادفع التعديلات إلى','Push changes to')} <code>main</code>. ${t('ينشر سير العمل محتويات','The workflow deploys only')} <code>build/site/</code> ${t('فقط. عدّل الروابط عند تغيير المستودع أو إصدار التنزيلات.','after checks. Update public links for a fork or new releases.')}</p>
      <a href="${repo}/blob/main/docs/PAGES.md">${t('تعليمات الصيانة','Maintenance instructions')}</a>`],
  ];
  return `<div class="wrap docs"><div class="eyebrow"><i></i>${t('للمطوّرين','Developers')}</div><h1>${t('دليل الدمج','Integration guide')}</h1>
    <div class="columns"><aside><strong>${t('في هذا الدليل','In this guide')}</strong>${sections.map(([id,a,e])=>`<a href="#${id}">${t(a,e)}</a>`).join('')}${studio}</aside>
    <div>${sections.map(([id,a,e,html])=>`<section id="${id}"><h2>${t(a,e)}</h2>${html}</section>`).join('')}</div></div></div>`;
}
