import {icon} from './icons.mjs';
import {chapters,snippet} from './developers.mjs';
import {examples,presets} from './examples.mjs';

function playground({t,escape}){
  return `<section class="lab" id="playground" aria-label="${t('جرّب المحرّك','Engine playground')}">
    <form id="program">
      <div class="lab-top"><label for="source">${icon('code')}${t('نصّ الخوارزمية','Pseudocode')}</label>
      <div class="presets"><button disabled type="button" id="restore" title="${t('استعادة المثال','Restore example')}" aria-label="${t('استعادة المثال','Restore example')}">${icon('reset')}</button>
      <select disabled id="preset" dir="ltr" aria-label="${t('اختر مثالًا','Choose an example')}">
        ${presets.map(({name,inputs,source})=>`<option data-inputs="${JSON.stringify(inputs)}" data-text="${encodeURIComponent(source)}">${name}</option>`).join('')}
      </select></div></div>
      <textarea disabled dir="ltr" id="source" maxlength="12000" autocomplete="off" spellcheck="false" wrap="off">${escape(presets[0].source)}</textarea>
      <div class="run-bar"><label for="inputs">${t('مدخلات','Inputs')} JSON</label>
      <input disabled dir="ltr" id="inputs" value="[7]" maxlength="2048" autocomplete="off" spellcheck="false">
      <button disabled type="submit">${icon('play')}${t('تشغيل','Run')}</button></div>
    </form>
    <div class="inspector">
      <div class="lab-top">${t('نتيجة التنفيذ','Execution result')}<b id="status" dir="ltr"></b></div>
      <p id="message" role="status">${t('جارٍ تحميل المحرّك…','Loading engine…')}</p>
      <div id="results" hidden>
        <div class="readouts" aria-live="polite"><div>${t('المخرجات','Output')}<samp id="output" dir="ltr"></samp></div>
          <div>${t('الذاكرة','Memory')}<samp id="memory" dir="ltr"></samp></div></div>
        <div class="lab-top"><label for="cursor">${t('الخطوة','Step')} <bdi id="position"></bdi></label><samp dir="ltr" id="event"></samp></div>
        <input dir="ltr" type="range" min="0" id="cursor" aria-describedby="hint">
        <p id="hint">${t('حرّك المؤشّر خطوة إلى الخلف. في أيّ خطوة ظهرت النتيجة؟','Move back one step. When did the output appear?')}</p>
        <details class="raw"><summary>${t('بيانات الخطوة','Inspect step JSON')}</summary>
          <pre dir="ltr" tabindex="0"><code id="step-json"></code></pre>
        </details>
      </div>
      <noscript>${t('فعّل JavaScript للتجربة أو نزّل الأمثلة أدناه.','Enable JavaScript to run the playground or download the examples below.')}</noscript>
    </div>
  </section>`;
}

export function engine(ctx){
  const {root,home,repo,t,mark}=ctx;
  const download=`<a class="button primary" href="${root}naffidh-engine.zip" download>${icon('download')}${t('تنزيل حزمة الأمثلة','Get the starter ZIP')}</a>`;
  const example=file=>snippet(ctx,file,examples[file]);
  const command=file=>snippet(ctx,'Terminal','node '+file+'.mjs');
  const sections=[
    ['start',t('شغّل أول برنامج','Run your first program'),`
      <p>${t('المحرّك وحدة JavaScript مستقلّة عن واجهة الاستوديو، تعمل في المتصفّح وفي Node.js.','The engine is a standalone JavaScript module for browsers and Node.js.')} <a href="${root}naffidh-engine.zip" download>${t('نزّل حزمة الأمثلة','Download the starter ZIP')}</a> ${t('للحصول على المحرّك ورخصته وكلّ الأمثلة في هذه الصفحة. فكّ ضغط الملف وافتح نافذة الأوامر في المجلّد الناتج. يكفي أن يكون لديك الإصدار 24 من Node.js أو إصدار أحدث، ولا حاجة إلى تثبيت حزم إضافية.','for the module, its license and every example on this page. Extract it, open a terminal in that folder and use Node.js 24 or later. There are no dependencies to install.')}</p>
      ${command('demo')}
      <p>${t('سترى <code>[14]</code>. يعيد المحرّك النتائج في مصفوفة لأن البرنامج قد يطبع أكثر من قيمة. افتح <code>demo.mjs</code> وغيّر المدخل من 7 إلى 12 ثم شغّل الملف مجدّدًا. النتيجة المتوقّعة <code>[24]</code>.','You should see <code>[14]</code>. Output is an array because a program can print more than once. Open <code>demo.mjs</code>, change the input from 7 to 12 and run it again. Expect <code>[24]</code>.')}</p>
      ${example('demo.mjs')}
      <h3>${t('ماذا تُعيد كلّ دالّة؟','What does each call give you?')}</h3>
      <dl>
        <dt>parseSource</dt><dd>${t('يحوّل نصّ الخوارزمية إلى مشروع قابل للتعديل. عند حدوث خطأ، اعرض الرسالة <code>message</code> وحدّد <code>line</code> و<code>column</code>. اختر <code>ar</code> للرسائل العربية أو <code>en</code> للإنجليزية.','Turns pseudocode into an editable project. On failure show <code>message</code> and point to <code>line</code> and <code>column</code>. Use <code>ar</code> or <code>en</code> for diagnostics.')}</dd>
        <dt>compile</dt><dd>${t('يحوّل المشروع إلى برنامج قابل للتنفيذ. احتفظ به لتجربة عدّة مدخلات ما دام النصّ ثابتًا.','Converts the project into an executable program. Keep that program for repeated runs until the source changes.')}</dd>
        <dt>run</dt><dd>${t('يشغّل البرنامج من البداية ويقرأ القيم بالترتيب الذي تَرِد به تعليمات <code>READ</code>. تحقّق من <code>status</code> قبل اعتماد النتيجة.','Starts a fresh execution and consumes values in READ order. Check <code>status</code> before treating the output as final.')}</dd>
        <dt>frame</dt><dd>${t('يعرض الذاكرة والمخرجات بعد عدد محدّد من الأحداث. جرّب 2 بدلًا من <code>trace.steps.length</code> وسترى أن قيمة Y هي 14، مع أن شاشة الإخراج لا تزال فارغة.','Reconstructs memory and output after a given number of events. Pass 2 instead of <code>trace.steps.length</code>: Y holds 14, but the output is still empty.')}</dd>
      </dl>`],
    ['browser',t('أضف تمرينًا إلى صفحة ويب','Add an exercise to a web page'),`
      <p>${t('افتح مجلّد الأمثلة عبر خادم محلي. إن كان Python 3 مثبتًا لديك فاستعمل الأمر أدناه، ثم افتح <code>http://127.0.0.1:8080/</code>. تحميل الوحدات من <code>file://</code> قد يفشل في المتصفّح.','Serve the extracted folder over HTTP. If you have Python 3, run the command below and visit <code>http://127.0.0.1:8080/</code>. Browsers can block module imports when you double-click an HTML file.')}</p>
      ${snippet(ctx,'Terminal','python -m http.server 8080 --bind 127.0.0.1')}
      <p>${t('يعرض المثال نموذجًا بسيطًا. نجهّز البرنامج مرّة واحدة عند تحميل الصفحة، ثم نشغّله في كلّ مرّة يرسل فيها المتعلّم عددًا. استخدم <code>valueAsNumber</code> لقراءة القيمة كعدد، فالمتصفّح يعيد قيمة الحقل نصًّا في العادة.','This page prepares the program once, then runs it each time the learner submits a number. Use <code>valueAsNumber</code>: the normal value of a form field is a string.')}</p>
      ${example('index.html')}
      <p>${t('لدمج المثال في موقعك انسخ <code>engine.js</code> بجانب الصفحة مع رخصته. عدّل مسار الاستيراد إن نقلته. يعمل المثال في المتصفّح مباشرةً، دون حساب أو إطار عمل أو خادم لتنفيذ الخوارزمية.','Copy <code>engine.js</code> and its license next to your page. Adjust the relative import if you move the module. Execution stays in the browser, with no framework or server endpoint required.')}</p>`],
    ['grade',t('اختبر الحلّ بمدخلات مختلفة','Check a submission against test cases'),`
      <p>${t('لنفترض أن طالبًا كتب برنامجًا يطبع 14 مهما كان العدد الذي تُدخله. إذا اختبرته بالعدد 7 وحده، فستبدو الإجابة صحيحة. لكن هل يضاعف البرنامج العدد فعلًا؟ جرّب الصفر وعددًا سالبًا أيضًا، وراجع المخرجات كلّها للتأكّد من أن البرنامج لا يطبع أسطرًا زائدة.','A learner submits a program that always prints 14. It passes the example input of 7. Does it really double a number? Try zero and a negative value too, and check the entire output so an extra print cannot slip through.')}</p>
      ${command('grade')}
      <div class="expect"><bdi>7 → 14 ✓</bdi><bdi>0 → 14 ✗</bdi><bdi>−3 → 14 ✗</bdi></div>
      ${example('grade.mjs')}
      <p>${t('بدّل <code>WRITE(14)</code> إلى <code>WRITE(X * 2)</code> وستنجح الحالات الثلاث. لفحص واجب بصيغة <bdi>.flow</bdi> استبدل تحليل النصّ بقراءة المشروع كما في مثال الملفّات.','Replace <code>WRITE(14)</code> with <code>WRITE(X * 2)</code> to pass all three cases. For a .flow submission, replace the parsing step with the file loader below.')}</p>
      <p class="note">${t('يتيح هذا المثال للطالب معرفة نتيجة محاولته فورًا. إذا كانت العلامة ستُحتسب في التقييم، فاحتفظ بالاختبارات الخاصة على الخادم وأعِد التصحيح هناك. ضع حدودًا لحجم المدخلات ووقت التنفيذ والذاكرة المتاحة لكلّ محاولة.','Use in-browser checks for feedback. For recorded grades, keep hidden cases on the server and run the checks there again. Bound the input size, execution time and memory per submission.')}</p>`],
    ['steps',t('اطلب المدخلات أثناء التنفيذ','Prompt for one input at a time'),`
      <p>${t('إذا أردت أن يُدخل الطالب القيم تباعًا أثناء تشغيل البرنامج، فأنشئ جلسة تنفيذ مستقلة لكلّ محاولة. في هذا المثال يطلب البرنامج عددين. عندما يُدخل الطالب 3، تُحفظ القيمة في A وينتظر البرنامج قيمة B. وإذا كتب كلمة بدلًا من عدد، يظلّ البرنامج بانتظار B دون أن يفقد قيمة A.','For a conversational exercise, keep one machine per attempt. This program asks for two integers. After 3, it needs B. If the learner enters “six”, the form rejects it before advancing the machine, so A is preserved.')}</p>
      ${command('tutor')}${example('tutor.mjs')}
      <p>${t('اربط <code>submit</code> بزرّ في واجهتك. تُنفّذ <code>step()</code> تعليمة واحدة في حالة <code>ready</code>، بينما تتقدّم <code>runUntilPause()</code> إلى القراءة التالية أو نهاية التنفيذ. استعمل <code>provideInput()</code> فقط عند الانتظار.','Connect <code>submit</code> to your form. For a single-instruction button, call <code>step()</code> when ready. For a conversation, <code>runUntilPause()</code> advances to the next question or the end. Call <code>provideInput()</code> only while waiting.')}</p>`],
    ['replay',t('ابنِ شريطًا لتتبّع التنفيذ','Build a replay slider'),`
      <p>${t('أثناء العدّ التنازلي، تُنفَّذ التعليمة نفسها بقيمة مختلفة كلّ مرّة. اربط شريط تمرير يتدرّج من 0 إلى <code>trace.steps.length</code> بالدالة التالية. كلّما حرّكت المؤشّر، ظهرت حالة البرنامج عند الخطوة المختارة من السجلّ نفسه.','A countdown visits the same instruction with different values. Connect a slider ranging from zero to <code>trace.steps.length</code> to the function below. Moving it just reads a different point in the same recording.')}</p>
      ${command('replay')}${example('replay.mjs')}
      <p>${t('القيمة <code>activeId</code> تحدّد آخر تعليمة نُفّذت. لتظليل التعليمة في موضعها الصحيح، استخدم النصّ الذي تُعيده الدالّة <code>print</code> تحديدًا. عند تغيير مدخل سابق شغّل البرنامج من جديد.','The <code>activeId</code> identifies the last executed instruction. Highlight the range in the exact text returned by <code>print</code>; the original formatting may differ. Changing an earlier input requires a fresh run.')}</p>`],
    ['events',t('اقرأ سجلّ الخطوات','Read a trace event'),`
      <p>${t('في <a href="#playground">قسم «جرّب المحرّك»</a> اختر <code>Double</code>، وافتح «بيانات الخطوة» ثم حرّك المؤشّر إلى الخطوة الثانية. يعرض المؤشّر الخطوات ابتداءً من 1، لذا تجد هذا الحدث في <code>trace.steps[1]</code>. أمّا الموضع 0 فيمثّل حالة البرنامج قبل التنفيذ.','In the <a href="#playground">playground</a>, choose Double, expand “Inspect step JSON” and drag to step 2. The slider counts completed instructions from 1, so this event lives at <code>trace.steps[1]</code>. Position 0 is the initial state.')}</p>
      <ul>
        <li><code>before</code> → <code>after</code>: ${t('قارن المتغيّرات لتلوين الخلايا التي تغيّرت فقط. هنا تتغيّر Y من <code>null</code> إلى 14.','Compare memory snapshots to highlight only cells that changed. Here Y moves from <code>null</code> to 14.')}</li>
        <li><code>value</code> → <code>output</code>: ${t('نتيجة العملية هي 14، لكنّ البرنامج لم يطبعها بعد. افحص <code>step.output !== null</code> حتى لا تُخفي الصفر أو <code>false</code>.','The assignment evaluates to 14 but prints nothing. Test <code>step.output !== null</code> so you keep valid outputs such as zero and <code>false</code>.')}</li>
        <li><code>branch</code> · <code>phase</code> · <code>iteration</code>: ${t('جرّب <code>Maximum</code> عند الخطوة 3 لمعرفة الفرع المختار، ثم <code>Countdown</code> لرؤية اختبار الحلقة عند كلّ تكرار.','Inspect Maximum at step 3 to see which branch ran. Switch to Countdown to see loop tests and iteration counts.')}</li>
      </ul>`],
    ['files',t('اقرأ ملفات الاستوديو','Read studio projects'),`
      <p>${t('يقرأ هذا المثال ملفّ <bdi>Double.flow</bdi> المرفق ويطبع الخوارزمية ثم بيانات المشروع. يقبل <code>decode</code> الإصدارات 1–4. قد ينجح فتح مسوّدة تحتوي على تعبير ناقص ما دامت بنية الملف سليمة، لذا تحقّق من صحّة البرنامج قبل تنفيذه.','This Node example reads the included <code>Double.flow</code>, prints its pseudocode, then prints the project JSON. <code>decode</code> accepts versions 1–4. A structurally valid draft can have unfinished expressions, so check compilation separately.')}</p>
      ${command('project')}${example('project.mjs')}
      <p>${t('في المتصفّح افحص <code>file.size</code> قبل <code>await file.text()</code>. يحدّد <code>resolveFlow</code> الأنواع التلقائية. لتوليد تمرين من برنامج جاهز استعمل <code>encode(fromProgram(program))</code> واحفظ الناتج بامتداد <bdi>.flow</bdi>.','In the browser, check <code>file.size</code> before calling <code>await file.text()</code>. Use <code>resolveFlow</code> to infer automatic declarations. To generate a starter file from a compiled program, save <code>encode(fromProgram(program))</code> as a .flow file.')}</p>`],
    ['reference',t('حالات التنفيذ والأخطاء','States and troubleshooting'),`
      <dl>${[
        ['ready',t('الآلة جاهزة لتنفيذ تعليمة. هذه الحالة خاصّة بالآلة التفاعلية.','The interactive machine can execute another instruction. Batch runs do not return this state.')],
        ['waiting',t('تحتاج التعليمة إلى قيمة أخرى. جرّب <code>[]</code> في المثال الأول. استأنف الآلة أو أعِد تشغيل <code>run</code> بكلّ المدخلات.','A READ needs another input. Try <code>[]</code> with Double. Resume a machine, or call <code>run</code> again with the complete input list.')],
        ['done',t('انتهى التنفيذ. من الطبيعي ألّا تظهر أيّ مخرجات إذا لم ينفّذ البرنامج تعليمة عرض.','Execution finished. An empty output is valid if no WRITE ran.')],
        ['error',t('افحص <code>code</code> و<code>nodeId</code>. جرّب <code>["7"]</code> بدل <code>[7]</code> لرؤية خطأ النوع. صحّح المدخل وابدأ محاولة جديدة.','Inspect <code>code</code> and <code>nodeId</code>. Try <code>["7"]</code> instead of <code>[7]</code> to trigger a type mismatch. Correct the input and start a new attempt.')],
        ['limited',t('توقّف البرنامج بعد 1000 حدث. تُحسب اختبارات الحلقات ضمنها. جرّب العدّ التنازلي من 500.','Execution hit the 1,000-event ceiling. Loop tests count as events. Try Countdown with <code>[500]</code>.')],
      ].map(([key,body])=>`<dt>${key}</dt><dd>${body}</dd>`).join('')}</dl>
      <p>${t('مرّر أعدادًا منتهية وقيمًا منطقية ونصوصًا. يتطلّب INTEGER عددًا صحيحًا آمنًا في JavaScript. تظهر أسماء المتغيّرات في الذاكرة بأحرف كبيرة، وتعني <code>null</code> أنّ القيمة لم تُحدّد بعد.','Supply finite numbers, booleans or strings. INTEGER requires a JavaScript safe integer. Memory keys are uppercase and <code>null</code> means the variable has no value yet.')}</p>
      <h3>${t('قبل نشر تطبيقك','Before you ship')}</h3>
      <p>${t('تتغيّر الملفات المتاحة للتنزيل مع كلّ تحديث للموقع. احتفظ في مشروعك بنسخة اختبرتها وأرفق بها رخصة MIT. لا توجد حزمة منشورة على npm. لبناء نسخة من المصدر،','These downloads follow the website build. Keep a tested copy in your project with the MIT notice. There is no published npm package. To build a specific revision,')} <a href="${home}developers/#host">${t('اتّبع خطوات البناء','follow the build guide')}</a>.</p>
      <div class="resources"><a href="${root}engine.js" download>engine.js ↓</a><a href="${root}LICENSE.txt">MIT</a><a href="${repo}/blob/main/src/engine.ts">TypeScript</a><a href="${repo}/blob/main/src/core/model.ts">Program · Run · Step</a></div>`],
  ];
  return `<div class="wrap docs"><div class="docs-head"><div class="eyebrow"><i></i>JavaScript · MIT</div>
    <h1>${t('محرّك','Naffidh')} ${mark(t('نَفِّذْ','Engine'))}</h1>
    <p>${t('شغّل الخوارزميات داخل تطبيقك. غيّر المدخل إلى <bdi>[12]</bdi>، واضغط «تشغيل»، ثم حرّك المؤشّر لترى كيف وصل البرنامج إلى النتيجة.','Run pseudocode inside your app. Change the input to <code>[12]</code>, press Run, then drag the slider to see how the program reached its answer.')}</p></div>
    ${playground(ctx)}
    <div class="resources kit">${download}<a href="#start">${t('البدء','Quick start')}</a><a href="#grade">${t('التصحيح الآلي','Grading')}</a><a href="#replay">${t('تتبّع التنفيذ','Replay')}</a><a href="#reference">${t('مرجع الحالات','States')}</a></div>
    ${chapters(t,sections)}</div>`;
}
