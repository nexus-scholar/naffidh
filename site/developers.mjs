import {icon} from './icons.mjs';

export function snippet({t,escape},label,text){
  // Highlight only trusted sample strings. Copy always reads the original text.
  const tokens=/(\/\/[^\n]*|'[^'\n]*'|`[^`]*`|\b(?:import|from|const|function|return|if|throw|await|new|export)\b|\b\d+\b)/g;
  const content=text.split(tokens).map((s,i)=>{
    if(i%2===0)return escape(s);
    const kind=s.startsWith('//')?'comment':/^['`]/.test(s)?'string':'keyword';
    return `<span class="${kind}">${escape(s)}</span>`;
  }).join('');
  return `<div class="snippet" dir="ltr"><div>${label}<button class="copy-code">${icon('copy')}<span aria-live="polite">${t('نسخ','Copy')}</span></button></div><pre tabindex="0"><code>${content}</code></pre></div>`;
}

export function chapters(t,sections){
  return `<div class="columns"><div class="toc">
    <strong>${t('في هذه الصفحة','On this page')}</strong>
    ${sections.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}
    <a href="#main">${t('العودة إلى أعلى الصفحة','Back to top')} ↑</a></div>
    <div class="chapters">${sections.map(([id,name,body])=>`<section id="${id}"><h2><a href="#${id}">${name}</a></h2>${body}</section>`).join('')}</div></div>`;
}

export function developers(ctx){
  const {t,repo,home,root,studio,mark}=ctx;
  const code=(label,text)=>snippet(ctx,label,text);
  const url='https://nexus-scholar.github.io/naffidh/studio/';
  const routes=[
    ['book','#web',t('أُعدّ درسًا','I’m building a lesson'),t('اعرض الاستوديو بجانب السؤال ودع الطالب يسلّم حلّه في ملفّ واحد.','Put the studio beside a prompt and collect the student’s work as a single file.'),t('تضمين الاستوديو','Embed the studio')],
    ['code',home+'engine/',t('أطوّر أداة تعليمية','I’m building a learning tool'),t('صمّم واجهتك، ودع المحرّك ينفّذ الخوارزمية ويعرض لك قيم المتغيّرات في كلّ خطوة.','Design your own interface. The engine runs pseudocode and gives you the values at every step.'),t('تجربة المحرّك','Explore the engine')],
    ['globe','#host',t('أُجهّز مخبر الإعلام الآلي','I manage a computer lab'),t('وزّع على التلاميذ نسخة تعمل دون إنترنت، أو أتِح لهم تشغيل المحرّر من خادم المدرسة.','Distribute an offline copy or serve the editor to every device on your school network.'),t('استضافة المحرّر','Host the editor')],
  ];
  const sections=[
    ['web',t('ضمّن الاستوديو في درس','Embed the studio in a lesson'),`
      <p>${t('لنفترض أنّك تكتب درسًا عن الإدخال والإخراج. اطلب من الطالب مضاعفة عدد ثم تحديد التعليمة التي تظهر عندها النتيجة. يمكنك تقديم التمرين كاملًا على منصّتك دون كتابة سطر واحد بلغة JavaScript.','Suppose you’re writing a lesson on input and output. Ask the learner to double a number and identify the instruction that prints it. You can deliver the whole exercise inside a course page with a few lines of HTML.')}</p>
      <h3>${t('ابدأ برابط','Start with a link')}</h3>
      <p>${t('أضف الرابط التالي إلى الدرس واضبطه ليُفتح في علامة تبويب جديدة. يناسب هذا الخيار مستخدمي الهواتف والمنصّات التي لا تسمح بتضمين الإطارات.','In an LMS, add the URL below as a resource and choose “Open in a new tab”. This gives phones the whole screen and works in course editors that strip embedded HTML.')}</p>
      ${code('URL',url)}
      <h3>${t('أو اجعل التمرين جزءًا من الصفحة','Keep the exercise on the page')}</h3>
      <p>${t('ضع الشيفرة التالية أسفل نصّ التمرين. يبدأ تحميل المحرّر عندما يقترب الطالب من موضعه في الصفحة. أضف أيضًا رابطًا مباشرًا لفتحه إذا منع المتصفّح الحفظ أو التنزيل داخل الإطار.','Paste this below the prompt. The browser can wait to load the studio until the learner scrolls near it. Keep the standalone link for browsers that restrict downloads or storage in frames.')}</p>
      ${code('HTML',`<a href="${url}"
   target="_blank" rel="noopener">Naffidh</a>

<iframe title="Naffidh — Double a number"
  src="${url}"
  style="width:100%;height:85vh;border:0"
  loading="lazy"></iframe>`)}
      <p class="note">${t('جرّب الصفحة بحساب طالب. إذا ظهر الإطار فارغًا، فتأكّد من أن سياسة','Test with a student account. If the frame is blank, check that your page’s')} <code>frame-src</code> ${t('تسمح بتحميل المحتوى من النطاق','policy permits')} <code>https://nexus-scholar.github.io</code>. ${t('لا يرسل الاستوديو علامة الطالب أو مشروعه إلى الصفحة عبر','The studio has no grading or project exchange API over')} <code>postMessage</code>.</p>
      ${studio}`],
    ['files',t('وزّع تمرينًا واجمع الحلول','Distribute and collect an assignment'),`
      <p>${t('تتبادل أنت والطالب المشروع في ملفّ <bdi>.flow</bdi> يضمّ التعليمات والتعريفات دون سجلّ التنفيذ. لذلك اذكر في نصّ التمرين القيم التي ستُدخلها عند اختبار الحلّ.','A <code>.flow</code> file carries the algorithm and declarations between the course and the editor. It carries no execution history. Include the inputs you’ll use for review in the assignment itself.')}</p>
      <ol>
        <li>${t(`أرفق <a href="${root}Double.flow" download>Double.flow</a> بالدرس واطلب من الطالب تعديل الخوارزمية لتضرب العدد في 3 بدلًا من 2.`,`Attach <a href="${root}Double.flow" download>Double.flow</a> to your lesson. Ask the learner to change the program so it triples a number.`)}</li>
        <li>${t('يختار الطالب «فتح» في الاستوديو، ثم يعدّل العملية ويجرّب إدخال 7 ثم 0. يُفترض أن يحصل على 21 في التجربة الأولى و0 في الثانية.','The learner chooses Open in the studio, edits the calculation and tries 7 and 0. The expected outputs are 21 and 0.')}</li>
        <li>${t('بعد تطبيق التعديلات يختار «حفظ نسخة» ويرفع الملفّ إلى منصّتك. لا تستطيع المنصّة الوصول إلى النسخة المحفوظة تلقائيًا في متصفّح الطالب.','After applying edits, the learner chooses Save a copy and uploads the file to your assignment. Autosave stays in the learner’s browser.')}</li>
      </ol>
      <p>${t('لفحص الملفّات آليًا،','To review submissions in code,')} <a href="${home}engine/#files">${t('اقرأ المشروع','load the project')}</a> ${t('ثم مرّر البرنامج إلى','and pass the compiled program to')} <a href="${home}engine/#grade">${t('اختبارات التصحيح الآلي','your test cases')}</a>.</p>
      <p>${t('في تطبيق أندرويد استخدم عنوان','On Android, share a')} <code>content://</code> ${t('مع إذن قراءة مؤقّت ونوع المحتوى','URI with a temporary read grant and MIME type')} <code>application/vnd.nexusscholar.naffidh+json</code>. ${t('إذا تجاهل مدير الملفّات نوع المحتوى فافتح الملفّ من الاستوديو.','If the provider drops the MIME type, use Open inside the studio.')}</p>`],
    ['engine',t('ابنِ واجهتك الخاصة','Build your own interface'),`
      <p>${t('إذا أردت إظهار تلميح بعد خطأ، أو تصحيح الإجابة في الصفحة نفسها، فاستخدم محرّك الاستوديو مباشرةً. مرّر إليه نصّ الخوارزمية وقيم الإدخال، وستحصل على سجلّ بالتعليمات المنفّذة وقيم المتغيّرات قبل كلّ تعليمة وبعدها.','Use the engine directly when your page needs to respond to a mistake, score an answer or animate a diagram of your own. Give it pseudocode and inputs. It returns a sequence of events with memory before and after each instruction.')}</p>
      <p id="steps">${t('على سبيل المثال، يمكن لموقعك إخفاء المخرجات والتوقّف عند الخطوة الثانية ليسأل: ما قيمة Y؟ ثم يعرض الإجابة دون إعادة تشغيل البرنامج.','For example, a quiz can pause at the second instruction and ask “What is Y?” while keeping later output hidden. Reveal the next step without rerunning the program.')}</p>
      <a class="button primary" href="${home}engine/">${icon('code')}${t('المحرّك والأمثلة التفاعلية','Engine playground & examples')}</a>`],
    ['host',t('استضف المحرّر على شبكتك','Host the editor on your network'),`
      <h3>${t('تشغيل النسخة الجاهزة','Use the ready-made build')}</h3>
      <p>${t(`نزّل <a href="${home}#downloads">النسخة المحمولة</a> وفكّ الضغط. للتشغيل دون اتصال، انسخ المجلّد كاملًا وافتح <code>index.html</code>. وللتشغيل عبر الشبكة، انقل محتوياته إلى مسار ثابت على خادم ملفات الويب مثل <code>/tools/naffidh/</code>. غيّر رابط الإطار إلى هذا المسار.`,`Download the <a href="${home}#downloads">portable ZIP</a> and extract it. For offline use copy the entire folder and open <code>index.html</code>. For a school network put the contents on your static web server at a fixed path such as <code>/tools/naffidh/</code>. Point the iframe there.`)}</p>
      <p>${t('افتح مثالًا ثم احفظ نسخة وأعِد فتحها على جهاز ثانٍ. كرّر التجربة بعد قطع الاتصال بالإنترنت. ستحتاج الأجهزة إلى الوصول إلى الخادم المحلي إذا لم تنسخ المجلّد إليها.','Open an example, export it and reopen it on a second device. Repeat with the internet disconnected. A network installation still needs access to the local server unless you copy the folder to each device.')}</p>
      <p class="note">${t('استخدم الرابط نفسه في كلّ مرّة. فالمشاريع التي تظهر للطالب تعتمد على ملفّه الشخصي في المتصفّح وعلى عنوان الموقع ومسار الصفحة. في المخبر، فعّل وضع الجهاز المشترك لإخفاء المشاريع وإيقاف الحفظ التلقائي. يستطيع أيّ شخص تعطيل هذا الوضع، لذا خصّص حسابًا لكلّ طالب لحماية خصوصيته.','Keep the same URL. The browser profile, origin and path affect which saves appear. Shared computer mode hides projects and stops new saves, but anyone can switch it off. Use separate accounts for privacy.')}</p>
      <h3>${t('البناء من إصدار محدّد','Build a pinned release')}</h3>
      <p>${t('إذا كنت تحتاج إلى مراجعة المصدر أو تعديل الواجهة، ثبّت Git وNode.js 24 فأحدث. تحدّد الأوامر التالية وسم الإصدار ليحصل جميع أعضاء الفريق على النسخة نفسها.','If you need to audit the source or change the interface, install Git and Node.js 24+. This example checks out a release tag so your team builds the same revision.')}</p>
      ${code('Shell',`git clone --branch v0.1.0-android.1 ${repo}.git
cd naffidh
npm ci
npm run build`)}
      <p>${t('انشر محتويات <code>build/web/</code> فقط. حافظ على بنية المجلّدات والخطوط وملفات الرخص. إذا احتجت إلى المحرّك وحده فستجده في <code>build/engine.js</code>.','Serve only the contents of <code>build/web/</code>. Preserve the relative paths, fonts and license files. The separate engine module is at <code>build/engine.js</code>.')}</p>`],
    ['pages',t('انشر نسختك على GitHub Pages','Publish your own GitHub Pages site'),`
      <p>${t('لاستضافة المحرّر وحده، ضع محتويات النسخة المحمولة في مجلّد <code>docs/</code> بمستودع جديد مخصّص له. ارفع التعديلات إلى الفرع <code>main</code>، ثم اختر','For the editor alone, create a dedicated repository, place the extracted portable files in <code>docs/</code> and push to <code>main</code>. Choose')} <bdi>Settings → Pages → Deploy from a branch → main → /docs</bdi>.</p>
      <p>${t('أمّا لنشر الموقع كاملًا بصفحاته والمحرّر، فانسخ المستودع الحالي إلى حسابك، وراجع الروابط، واتّبع','To publish the full bilingual website with the studio, fork the current repository, review the links, then follow the')} <a href="${repo}/blob/main/docs/PAGES.md">${t('دليل النشر عبر GitHub Actions','GitHub Actions instructions')}</a>.</p>`],
    ['native',t('تخصيص الواجهة وإعداد التطبيق للتثبيت','Customize the UI or ship a native app'),`
      <p>${t('إذا أردت إضافة شريط أدوات أو تغيير طريقة تخزين الملفات، ابدأ من','To add a toolbar or change the storage layer, start with')} <a href="${repo}/blob/main/src/app.tsx">src/app.tsx</a> ${t('ومكوّنات Preact في','and the Preact components in')} <code>src/components/</code>. ${t('طبقة الربط الداخلية تتغيّر مع المحرّر. اعتمد إصدارًا محدّدًا واختبر الواجهة بالعربية والإنجليزية.','The internal mounting code can change between releases. Pin a revision and test both layout directions.')}</p>
      <p>${t('اختر المنصّة التي تريد إعداد التطبيق لها، وثبّت المتطلّبات المذكورة في','Set up the target toolchain using the')} <a href="${repo}/blob/main/docs/DEVELOPMENT.md">${t('دليل البناء','build guide')}</a>:</p>
      <ul><li>Windows · Tauri + WebView2: <code>npm run windows</code></li>
      <li>Android · Tauri + SDK/NDK: <code>npm run android:init</code> → <code>npm run android:apk</code></li>
      <li>Debian · ${t('تشغيل المحرّر في المتصفّح دون إنترنت','offline browser launcher')}: <code>python3 scripts/package-linux.py</code></li></ul>
      <p>${t('استخدم معرّف تطبيقك ومفاتيح توقيعك، وأبقِ إشعارات MIT ورخص التبعيات والخطوط مع النسخة التي توزّعها.','Use your own app IDs and signing keys. Include MIT, dependency and font notices when redistributing.')}</p>`],
  ];
  return `<div class="wrap docs"><div class="docs-head"><div class="eyebrow"><i></i>${t('دليل المطوّرين','Developer guide')}</div>
    <h1>${t('ماذا تريد أن','What are you')} ${mark(t('تبني','building'))}${t('؟','?')}</h1>
    <p>${t('يمكنك إضافة محرّر نَفِّذْ إلى صفحة الدرس مباشرةً، أو استخدام محرّك JavaScript داخل تطبيقك.','Use the complete editor in your course, or take just the JavaScript engine and build your own experience around it.')}</p></div>
    <div class="routes">${routes.map(([symbol,href,title,body,link])=>`<a class="route" href="${href}"><span class="tile">${icon(symbol)}</span><h2>${title}</h2><p>${body}</p><strong>${link}${icon('arrow')}</strong></a>`).join('')}</div>
    ${chapters(t,sections)}</div>`;
}
