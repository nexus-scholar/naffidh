import {parseSource,compile,run,frame,print} from './engine.js';

const lang=document.documentElement.lang;
const t=(ar,en)=>lang==='ar'?ar:en;
const el=id=>document.getElementById(id);
const cursor=el('cursor');
let recording;

function clear(status,message){
  recording=null;
  el('results').hidden=true;
  el('status').textContent=status;
  el('message').textContent=message;
}
function renderFrame(){
  if(!recording)return;
  const {program,trace,printed}=recording;
  const view=frame(program,trace,cursor.valueAsNumber);
  const range=printed.ranges.get(view.activeId);
  el('position').textContent=`${view.visibleRows} / ${trace.steps.length}`;
  el('event').textContent=range?printed.text.slice(range.start,range.end).trim():'START';
  el('memory').textContent=Object.entries(view.memory).map(([key,value])=>
    `${key} = ${value===null?'—':JSON.stringify(value)}`).join('   ')||'—';
  el('output').textContent=JSON.stringify(view.output);
  el('step-json').textContent=JSON.stringify(trace.steps[view.visibleRows-1]??{memory:view.memory},null,2);
}
function execute(){
  try{
    const parsed=parseSource(el('source').value,lang);
    if(!parsed.ok){
      clear('parse',`${t('السطر','Line')} ${parsed.line}:${parsed.column} · ${parsed.message}`);
      return;
    }
    const result=compile(parsed.project,lang);
    if(!result.ok)return clear('compile',result.message);
    let inputs;
    try{inputs=JSON.parse(el('inputs').value);}catch{/* Explain the expected shape below. */}
    if(!Array.isArray(inputs)||inputs.some(v=>!['string','number','boolean'].includes(typeof v))){
      clear('JSON',t('أدخل القيم في مصفوفة مثل [3, 9]. يمكنك استخدام أعداد أو نصوص أو قيم منطقية.','Use a JSON array of numbers, strings or booleans such as [3, 9].'));
      return;
    }
    const trace=run(result.program,inputs);
    const messages={
      done:'',
      waiting:t('يحتاج البرنامج إلى قيمة أخرى. أضفها إلى المصفوفة ثم أعد التشغيل.','Add another value to the input array and run again.'),
      limited:t('توقّف التنفيذ بعد 1000 حدث. راجع شرط الحلقة.','Reached 1,000 events. Check the loop condition.'),
      error:t('تحقّق من أنواع المدخلات والعملية الحسابية.','Check the input types and arithmetic.'),
    };
    clear(trace.status,trace.status==='done'?'':`${trace.code} · ${messages[trace.status]}`);
    recording={program:result.program,trace,printed:print(result.program)};
    cursor.max=trace.steps.length;
    cursor.value=cursor.max;
    cursor.disabled=!trace.steps.length;
    renderFrame();
    el('results').hidden=false;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el('output').animate([{opacity:.3,translate:'0 4px'},{opacity:1,translate:'0 0'}],250);
    }
  }catch(err){
    clear('error',t('تعذّر تشغيل المثال. راجع النصّ وحاول مجدّدًا.','Could not run this example. Check the source and try again.'));
  }
}
el('program').addEventListener('submit',event=>{event.preventDefault();execute();});
function restore(){
  const {text,inputs}=el('preset').selectedOptions[0].dataset;
  el('source').value=decodeURIComponent(text);
  el('inputs').value=inputs;
  execute();
}
el('preset').addEventListener('change',restore);
el('restore').addEventListener('click',restore);
for(const field of ['source','inputs']){
  el(field).addEventListener('input',()=>{
    if(recording||el('status').textContent)clear('',t('اضغط «تشغيل» لتجربة التعديل.','Press Run to try your changes.'));
  });
}
cursor.addEventListener('input',renderFrame);
execute();
for(const control of el('program').elements)control.disabled=false;
