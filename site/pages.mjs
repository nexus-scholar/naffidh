import {icon} from './icons.mjs';
import {developers} from './developers.mjs';
import {engine} from './engine.mjs';

const repo='https://github.com/nexus-scholar/naffidh';
const mark=text=>`<span class="mark">${text}<svg aria-hidden="true" viewBox="0 0 220 22" preserveAspectRatio="none"><path d="M4 16Q93-1 215 10Q118 6 27 19" fill="none" stroke="#ffbb36" stroke-width="7" stroke-linecap="round"/></svg></span>`;
const star=`<svg aria-hidden="true" class="spark" viewBox="0 0 42 46"><path d="M21 2Q20 21 2 23Q19 24 21 44Q24 25 40 23Q23 21 21 2Z" fill="#ffd367" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function render({lang,section,root,frames,lessonContent}){
  const ar=lang==='ar';
  const t=(a,e)=>ar?a:e;
  const home=root+(ar?'':'en/');
  const page=section?section+'/':'';
  const learning=section.startsWith('learn/');
  const other=root+(ar?'en/':'')+(learning?'guide/':page);
  const name=t('نَفِّذْ','Naffidh');
  const nav=[['',t('الرئيسية','Home')],['#features',t('المزايا','Features')],['#downloads',t('التنزيلات','Downloads')],
    ['guide/',t('دليل الاستخدام','Tutorial')],['developers/',t('للمطوّرين','Developers')],['engine/',t('المحرّك','Engine')]];
  if(ar)nav.splice(1,0,['learn/introduction/','تعلّم']);
  const title=learning?(section==='learn/flowcharts'?'كيف تختبر مخططًا انسيابيًا؟':'كيف تعمل الخوارزمية؟'):section?nav.find(([url])=>url===page)[1]:t('استوديو الخوارزميات','Algorithm Studio');
  const intro=t('ارسم مخطّطًا انسيابيًا أو اكتب الخوارزمية، ثم نفّذها خطوة بخطوة لترى كيف تتغيّر قيم المتغيّرات في الذاكرة.','Draw a flowchart or write pseudocode, then watch the values in memory change one instruction at a time.');
  const studio=`<a class="button primary" data-studio href="${root}studio/" ${section?'target="_blank" rel="noopener"':''}>${icon('play')}${t('افتح الاستوديو','Open studio')}</a>`;
  const logo=`<a class="brand" href="${home}"><img src="${root}studio/naffidh.svg" alt="" width="44" height="44">${name}</a>`;
  const docs={t,repo,home,root,studio,escape,mark};
  const body=learning?lessonContent:section==='developers'?developers(docs):section==='engine'?engine(docs):
    section==='guide'?guide({t,studio,root,ar,frames}):landing({t,home,studio,ar,frames,intro});
  const description=section==='engine'?t('استخدم محرّك نَفِّذْ في JavaScript لتصحيح التمارين آليًا أو تتبّع تنفيذ الخوارزميات.','Try the Naffidh JavaScript engine. Build a grader, interactive exercise or trace viewer with runnable examples.'):
    section==='developers'?t('أضف محرّر الخوارزميات إلى درس أو استضفه على منصّتك.','Embed the studio, self-host the editor, or build a custom tool using the Naffidh engine.'):intro;
  return `<!doctype html>
<html lang="${lang}" dir="${ar?'rtl':'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} — ${title}</title><meta name="description" content="${description}">
${learning?'<link rel="stylesheet" href="lesson.css"><script type="module" src="lesson.js"></script>':`<link rel="alternate" hreflang="ar" href="${root}${page}"><link rel="alternate" hreflang="en" href="${root}en/${page}">`}
<link rel="icon" href="${root}studio/naffidh.svg"><link rel="stylesheet" href="${root}style.css">
${['developers','engine'].includes(section)?`<link rel="stylesheet" href="${root}docs.css">`:''}
<script defer src="${root}site.js"></script>${section==='engine'?`<script type="module" src="${root}playground.js"></script>`:''}</head>
<body><a class="skip" href="#main">${t('انتقل إلى المحتوى','Skip to content')}</a>
<header><div class="wrap top">${logo}
<nav id="nav" aria-label="${t('التنقل','Main')}">${nav.map(([url,label])=>`<a href="${home}${url}" ${(url===page || (learning && url==='learn/introduction/'))?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
<div class="tools"><a class="language" href="${other}" lang="${ar?'en':'ar'}">${icon('globe')}${t('English','العربية')}</a>
<a class="git" href="${repo}" dir="ltr" aria-label="GitHub">${icon('github')}<span>GitHub</span></a>
<button class="toggle" aria-label="${t('القائمة','Menu')}" aria-controls="nav" aria-expanded="false">${icon('menu')}</button></div>
</div></header><main id="main">${body}</main>
<footer>
<div class="wrap author">
  <span>${t('من تطوير معاذ بخوش','Created by Mouadh Bekhouche')}</span>
  <a href="https://mouadh.info/${ar?'ar/':''}">${t('أعمالي','Portfolio')}</a>
  <a href="https://mouadh.info/cv/" hreflang="en">${t('السيرة الذاتية','CV')}</a>
</div>
<div class="wrap">${logo}<a href="${repo}">nexus-scholar</a><a href="${repo}/blob/main/LICENSE">${t('رخصة','License')} MIT</a><a href="${repo}/issues">${t('أبلغ عن مشكلة','Report an issue')}</a><a href="${repo}/blob/main/SECURITY.md">${t('الأمان','Security')}</a></div></footer></body></html>`;
}

function demo({t,ar,frames},start=2){
  const state=frames[start];
  const prev=t('الخطوة السابقة','Previous step'),next=t('الخطوة التالية','Next step'),reset=t('من البداية','Restart');
  const nodes=['START','READ(X)','Y ← X × 2','WRITE(Y)','END'];
  return `<div class="drawing"><div class="demo" dir="ltr" data-step="${start}" data-frames='${JSON.stringify(frames.map(f=>[f.memory.X,f.memory.Y,f.output[0]]))}'>
    <div class="paper">
      <div class="bar"><i></i><i></i><i></i><b>Double.flow</b>${icon('flow')}</div>
      <div class="chart">${nodes.map((node,i)=>`<div class="node n${i}${i===start?' current':''}"><span>${node}</span></div>`).join('')}</div>
    </div>
    <svg class="rays" viewBox="0 0 62 60" aria-hidden="true"><path d="m5 43 28 6M15 11l24 24M46 4l6 24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>
    ${star}${star}
    <svg class="dash" viewBox="0 0 130 100" aria-hidden="true"><path d="M2 93C49 81 37 29 69 48S53 90 52 52Q51 12 115 9" fill="none" stroke="currentColor" stroke-dasharray="6 6" stroke-width="2.6" stroke-linecap="round"/><path d="m104 1 14 8-12 10" fill="none" stroke="currentColor" stroke-width="3"/></svg>
    <div class="memory sticker"><strong dir="${ar?'rtl':'ltr'}">${icon('memory')}${t('الذاكرة','Memory')}</strong>
      <div>X <b data-value="0">${state.memory.X??'—'}</b></div><div>Y <b data-value="1">${state.memory.Y??'—'}</b></div></div>
    <div class="console sticker"><strong>${icon('terminal')}${t('المخرجات','Output')}</strong><div><span data-value="2">${state.output[0]??''}</span><i></i></div></div>
    <div class="transport">
      <button data-move="reset" title="${reset}" aria-label="${reset}">${icon('reset')}</button>
      <button data-move="prev" title="${prev}" aria-label="${prev}">${icon('prev')}</button>
      <button data-move="play" aria-label="${t('تشغيل','Play')}">${icon('play')}${icon('pause')}</button>
      <button data-move="next" title="${next}" aria-label="${next}">${icon('next')}</button>
      <span aria-live="polite"><b data-count>${start}</b> / 3<span class="sr"></span></span>
    </div>
  </div></div>`;
}

function landing(ctx){
  const {t,home,studio,intro}=ctx;
  const features=[
    ['flow','ارسم مخطّطك','Build a flowchart','ضع كلّ تعليمة حيث تريد. اسحبها إلى داخل شرط أو حلقة، وتراجع عن أيّ تعديل لتجرّب ترتيبًا آخر.','Place instructions, drag them into a branch or loop, and undo a change to try a different order.'],
    ['code','من المخطّط إلى النصّ','Switch to pseudocode','عدّل نصّ الخوارزمية ثم طبّق التعديلات على المخطّط. وعلى الشاشات الكبيرة يمكنك عرض النصّ والمخطّط جنبًا إلى جنب.','Edit the text and apply your changes to the diagram. On a wide screen, see both side by side.'],
    ['trace','تحكّم في التنفيذ','Step through a run','أدخل قيمة ونفّذ تعليمة واحدة في كلّ مرّة. يمكنك الرجوع إلى أيّ خطوة في جدول التتبّع لتعرف متى تغيّرت النتيجة.','Enter a value, step forward, then jump to any row in the trace table to find where the result changed.'],
    ['memory','راقب الذاكرة','Inspect memory','عندما تتغيّر قيمة متغيّر، تضيء خليّته. قارن القيمة المحفوظة في الذاكرة بما يظهر على شاشة الإخراج.','A cell lights up when its value changes. Compare what the program stores with what it prints.'],
    ['book','ابدأ بمثال جاهز','Explore 13 examples','جرّب أحد الأمثلة الثلاثة عشر، من مضاعفة عدد إلى حساب تكلفة المشتريات. بدّل بين العربية والإنجليزية.','Try doubling a number or calculating a shopping bill. Switch between Arabic and English as you work.'],
    ['shield','احتفظ بعملك','Keep your work','تُحفظ مشاريعك تلقائيًا على جهازك. يمكنك إيقاف الحفظ التلقائي على الأجهزة المشتركة ونقل مشروعك إلى جهاز آخر في ملفّ <bdi>.flow</bdi>.','Projects autosave locally. Turn saving off on a shared computer and take your work with you in a .flow file.'],
  ];
  return `<section class="hero"><div class="wrap split"><div class="pitch">
    <div class="eyebrow"><i></i>${t('استوديو الخوارزميات','Algorithm Studio')}</div>
    <h1>${t('ارسمها. نفّذها.','Draw it. Run it.')}<br>${mark(t('تتبّعها.','Trace it.'))}
    <svg class="curl" aria-hidden="true" viewBox="0 0 160 90"><path d="M154 23C116 95 49 64 80 40S103 105 8 52M30 47 6 51 15 74" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg></h1>
    <p>${intro}</p>
    <div class="actions">${studio}<a href="#downloads" class="button">${icon('download')}${t('تنزيل التطبيق','Download app')}</a></div>
    <div class="fine">${t('مجاني ومفتوح المصدر','Free & open source')}<i></i>${t('لا يحتاج إلى حساب','No account')}<i></i>${t('يعمل دون اتصال','Offline editions')}</div>
  </div>${demo(ctx)}</div></section>
  <section class="band" id="features"><div class="wrap">
    <h2>${t('ماذا يقدّم لك','What can')} ${mark(t('نَفِّذْ','Naffidh'))}${t('؟',' do?')}</h2>
    <div class="features">${features.map(([symbol,a,e,ar,en])=>`<article><span class="tile">${icon(symbol)}</span><h3>${t(a,e)}</h3><p>${t(ar,en)}</p></article>`).join('')}</div>
    <a class="link" href="${home}guide/">${t('جرّب الدرس الأول','Try the first tutorial')}${icon('arrow')}</a>
  </div></section>
  <section class="engine-banner wrap"><div>
    <div class="eyebrow"><i></i>${t('للمطوّرين','For developers')}</div>
    <h2>${t('محرّك نَفِّذْ في تطبيقك','Naffidh inside your app')}</h2>
    <p>${t('دع طلابك يجرّبون حلولهم في صفحة الدرس نفسها. اختبر كلّ حلّ بمدخلات مختلفة وأرِ الطالب في أيّ خطوة تغيّرت النتيجة.','Let students test a solution right inside a lesson. Run their pseudocode with different inputs and show the exact step where a value changed.')}</p>
    <a class="link" href="${home}engine/">${t('جرّب المحرّك بالأمثلة','Try the engine and explore examples')}${icon('arrow')}</a>
  </div><div class="mini-code" dir="ltr"><strong>${icon('terminal')} JavaScript</strong>
    <pre><code><em>const</em> trace = <b>run</b>(program, [7]);
<em>const</em> view = <b>frame</b>(program, trace, 3);

view.memory  <span>// { X: 7, Y: 14 }</span>
view.output  <span>// [14]</span></code></pre></div></section>
  ${downloads(t)}
  <section class="dark"><div class="wrap"><div><h2>${t('أضف نَفِّذْ إلى منصّتك','Bring Naffidh to your platform')}</h2>
    <p>${t('أضف المحرّر إلى صفحة الدرس أو صمّم تمارينك باستخدام محرّك التنفيذ.','Embed the editor in a lesson or use the engine to build exercises.')}</p></div>
    <a href="${home}developers/" class="button">${icon('code')}${t('دليل المطوّرين','Developer guide')}</a></div></section>`;
}

function downloads(t){
  const base=repo+'/releases/download/v0.1.0';
  const builds=[
    ['globe',t('النسخة المحمولة','Portable web'),'ZIP · 140 KB','naffidh-0.1.0-portable.zip','فكّ ضغط الملف، ثم افتح <bdi>index.html</bdi> في المتصفّح دون اتصال.','Extract the entire folder and open index.html in your browser offline.'],
    ['android','Android','ARM64 APK · 10 MB','naffidh-0.1.0-android-arm64.apk','نسخة موقّعة تعمل على أندرويد 8 والإصدارات الأحدث. حدّث WebView وأبقِ Play Protect مفعّلًا.','Signed for Android 8+ with a current WebView. Keep Play Protect enabled.'],
    ['windows','Windows','x64 EXE · 3.7 MB','naffidh-0.1.0-windows-x64-unsigned-setup.exe','ملف التثبيت غير موقّع. قد يمنع النظام تشغيله أو يطلب منك تنزيل WebView2.','Unsigned installer. Windows may block it. Setup may download WebView2.'],
    ['linux','Ubuntu / Debian','DEB · 132 KB','naffidh_0.1.0.preview1-1_all.deb','يفتح المحرّر المحلي في المتصفّح الافتراضي. يتطلّب <bdi>xdg-utils</bdi>.','Launches the offline editor in the default browser. Requires xdg-utils.'],
  ];
  return `<section id="downloads" class="wrap band"><h2>${t('نزّل','Download')} ${mark(t('نَفِّذْ','Naffidh'))}</h2>
    <p>${t('الإصدار التجريبي','Public preview')} <bdi>0.1.0</bdi> · ${t('اختر النسخة المناسبة لجهازك.','Choose your offline edition.')}</p>
    <div class="downloads">${builds.map(([symbol,title,size,file,a,e])=>`<article>${icon(symbol)}<h3><bdi>${title}</bdi></h3><small dir="ltr">${size}</small><p>${t(a,e)}</p>
    <a class="button" aria-label="${t('تنزيل','Download')} ${title}" href="${base}${symbol==='android'?'-android.1':''}/${file}">${icon('download')}${t('تنزيل','Download')}</a></article>`).join('')}</div>
    <div class="checks"><a href="${repo}/releases">${t('كلّ الإصدارات','All releases')}</a><a href="${base}/SHA256SUMS">${t('بصمات الملفات','Desktop & ZIP')} SHA256</a><a href="${base}-android.1/SHA256SUMS">Android SHA256</a><a href="${repo}/blob/main/SECURITY.md">${t('التحقّق من التوقيع','Verify signature')}</a></div>
  </section>`;
}

function guide(ctx){
  const {t,studio,root}=ctx;
  const steps=[
    ['افتح المثال','Open the example','اختر «الأمثلة» ثم «مضاعفة عدد». على الحاسوب، اختر «معًا» لعرض المخطّط والنصّ جنبًا إلى جنب. على الهاتف بدّل بين «مخطّط» و«خوارزمية».','Choose Examples → Double a number. On a computer, select Both to compare diagram and code. On a phone, switch between the diagram and pseudocode.'],
    ['أدخل العدد 7','Enter the number 7','اضغط «تنفيذ»، واكتب 7 ثم اضغط Enter. تقرأ التعليمة <code>READ(X)</code> العدد وتضعه في المتغيّر X.','Choose Run, type 7 and press Enter. The instruction <code>READ(X)</code> stores your input in X.'],
    ['راقب الذاكرة','Look at memory','اضغط «خطوة» مرّة واحدة. أصبحت قيمة المتغيّر Y الآن 14. لماذا لا تزال شاشة الإخراج فارغة؟','Press Step once. Y is now 14. Why is the output screen still blank?'],
    ['اعرض النتيجة','Print the result','اضغط «خطوة» مرّة أخرى. تُظهر التعليمة <code>WRITE(Y)</code> العدد 14 على الشاشة. أمّا الخطوة السابقة فحفظت النتيجة في الذاكرة فقط.','Press Step again. Now <code>WRITE(Y)</code> prints 14. The previous calculation only stored the result.'],
    ['ارجع وقارن','Go back and compare','اختر «رجوع» أو افتح «جدول التتبّع» واختر الخطوة 2. لاحظ أن العدد 14 اختفى من الشاشة، لكنّه ما زال محفوظًا في الذاكرة. أعد التجربة بالعدد 12.','Choose Back or open the Trace table and select step 2. The output disappears but Y stays at 14. Restart and try 12 instead.'],
    ['احفظ مشروعك','Save your project','عُد إلى التحرير وطبّق تعديلاتك، ثم اختر «حفظ نسخة» (ضمن ⋯ على الهاتف). افتح ملفّ <bdi>.flow</bdi> من الصفحة الرئيسية على جهاز آخر.','Return to editing and apply your changes. Choose Save a copy (under ⋯ on phones). Use Open on another device to load the .flow file.'],
  ];
  return `<div class="wrap lesson"><section class="split"><div class="pitch"><div class="eyebrow"><i></i>${t('الدرس الأول · ٣ دقائق','First lesson · 3 minutes')}</div>
    <h1>${mark(t('مضاعفة عدد','Double a number'))}</h1>
    <p>${t('متى يظهر العدد 14 على الشاشة؟ جرّب أزرار الخطوات أسفل المخطّط، ثم كرّر التجربة في الاستوديو.','When does 14 appear on screen? Use the controls under the diagram, then repeat the experiment in the studio.')}</p>
    <div class="actions">${studio}<a class="button" download href="${root}Double.flow">${icon('download')}Double.flow</a></div>
    </div>${demo(ctx,0)}</section>
    <div class="walkthrough"><ol>${steps.map(([a,e,ar,en],i)=>`<li><h2>${t(a,e)}</h2><p>${t(ar,en)}</p>${i===2?`<img loading="lazy" width="1280" height="720" src="${root}screenshots/${t('step-ar','output-en')}.png" alt="${t('الخطوة الثانية: القيمة في الذاكرة','After the next step: 14 on screen')}">`:''}</li>`).join('')}</ol>
    <aside><h3>${t('على جهاز مشترك','On a shared computer')}</h3><p>${t('فعّل «أستخدم جهازًا مشتركًا» قبل البدء لإخفاء المشاريع وإيقاف الحفظ التلقائي. يمكن لأيّ شخص تعطيل هذا الخيار. قبل أن تغادر، احتفظ بنسخة من عملك واحذف الملفات التي نزّلتها على الجهاز.','Select “I’m using a shared computer” before starting to hide projects and disable autosave. This does not lock the profile. Take your exported copy and remove local downloads before leaving.')}</p></aside>
    ${studio}</div></div>`;
}
