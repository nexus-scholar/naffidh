import {$,viewer,scene,chapters,number,stopEffects,effect,enter,emphasize,syncMotion} from '../introduction/viewer.js';
import {steps} from './steps.js';
const ids=Object.keys(steps);
const options=document.createElement('div');
options.className='quiz';
const response=document.createElement('p');
response.setAttribute('role','status');
$('.coach').append(options,response);
function feedback(text,correct){
  response.textContent=text;
  response.dataset.correct=String(correct);
  effect(response,enter);
}
function showGrade(m){
  const pass=scene.PanelRun.decision(m,'>=',10);
  const doc=scene.document;
  const diagram=scene.PanelDiagram.decision({active:pass});
  doc.querySelector('#board svg.diagram').replaceWith(diagram);
  doc.querySelector('.notes').replaceChildren(scene.studioState({
    values:{M:m},output:[pass?'نَاجِحٌ':'غَيْرُ نَاجِحٍ'],lines:1,
    action:pass?'بَلَغَ الْمُعَدَّلُ ١٠ أَوْ تَجَاوَزَهَا.':'الْمُعَدَّلُ أَقَلُّ مِنْ ١٠.'
  }));
  for(const button of options.children)button.setAttribute('aria-pressed',String(Number(button.textContent)===m));
  effect(diagram.querySelector('.selected'),emphasize);
  effect(doc.querySelector('.notes output'),enter,320,180);
}
function gradeExplorer(){
  for(const m of [9.5,10,14]){
    const button=document.createElement('button');
    button.className='button';
    button.dir='ltr';
    button.textContent=m;
    button.onclick=()=>showGrade(m);
    options.append(button);
  }
  showGrade(9.5);
}
function update(){
  const {id,index,total}=scene.currentPause;
  if(ids[index]!==id)throw Error('Unmatched lesson step '+id);
  const [cue,action,choices]=steps[id];
  const doc=scene.document;
  stopEffects();
  syncMotion();
  const previous=viewer.dataset.step;
  viewer.dataset.step=id;
  doc.body.dataset.step=id;
  $('#phase').textContent=doc.querySelector('#mode').textContent;
  $('#position').textContent=number.format(index+1)+' مِنْ '+number.format(total);
  $('progress').max=total;
  $('progress').value=index+1;
  $('#back').disabled=index===0;
  $('#next span').textContent=action;
  const chapter=chapters.findLastIndex(button=>ids.indexOf(button.dataset.pause)<=index);
  $('.mobile-path').selectedIndex=chapter;
  chapters.forEach((button,i)=>button.setAttribute('aria-current',chapter===i?'step':'false'));
  $('.coach strong').textContent=choices?'اِخْتَرْ':id==='boundary'||id==='trial'?'جَرِّبْ':'فَكِّرْ قَلِيلًا';
  $('#cue').replaceChildren(...cue.split(/([A-Z])/).map((part,i)=>{
    if(i%2===0)return part;
    const code=document.createElement('bdi');
    code.textContent=part;
    return code;
  }));
  $('#guess').hidden=id!=='boundary';
  $('#guess span').textContent='الْمُعَدَّلُ';
  $('#guess').reset();
  response.textContent='';
  options.replaceChildren();
  if(id==='equal'){
    $('.coach strong').textContent='جَرِّبْ';
    gradeExplorer();
  }
  for(const [label,reason,correct=false] of choices||[]){
    const button=document.createElement('button');
    button.className='button';
    button.dir=/^[A-Za-z0-9]/.test(label)?'ltr':'rtl';
    button.textContent=label;
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>{
      for(const other of options.children)other.setAttribute('aria-pressed',String(other===button));
      button.dataset.correct=String(correct);
      if(id==='link'){
        const chart=scene.PanelDiagram.panel({link:label,active:correct?'1:0':undefined});
        doc.querySelector('#board svg.diagram').replaceWith(chart);
      }
      if(id==='repair'){
        const writes=doc.querySelector('#writes bdi');
        writes.textContent='Write(S) → '+label;
        effect(writes,enter);
        const output=scene.runPanel(3,5,!correct).output;
        const screen=doc.querySelector('#screen');
        screen.replaceChildren(scene.studioMonitor(output));
        effect(screen.querySelector('output'),enter,300,150);
      }
      feedback(reason,correct);
    };
    options.append(button);
  }
  const find=s=>doc.querySelector(s);
  effect(find('.selected'),emphasize,380);
  effect(find('.cell.changed .cell-value'),enter,300,140);
  effect(find('.notes tr:last-child'),enter,310,110);
  effect(find('.studio-monitor:not(.blank) output'),enter,300,180);
  effect(find('.taken'),enter,260,140);
  if(previous && !document.fullscreenElement){
    const box=$('.viewer').getBoundingClientRect();
    if(box.top<0||box.bottom>innerHeight)$('.viewer').scrollIntoView({block:box.height>innerHeight?'start':'nearest'});
  }
}
$('#guess').onsubmit=e=>{
  e.preventDefault();
  const raw=$('#guess input').value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[٫,]/,'.');
  const m=Number(raw);
  if(!/^\d+(\.\d+)?$/.test(raw)||m>20)return feedback('أَدْخِلْ مُعَدَّلًا مِنْ ٠ إِلَى ٢٠.',false);
  const test=op=>scene.PanelRun.decision(m,op,10);
  const table=scene.document.querySelector('.notes table');
  table.querySelector('[data-test]')?.remove();
  const row=table.insertRow(m<9.5?1:m>14?3:2);
  row.dataset.test='true';
  for(const value of [m,test('>')?'نَعَمْ':'لَا',test('>=')?'نَعَمْ':'لَا']){
    const cell=row.insertCell();
    cell.dir='auto';
    cell.textContent=value;
  }
  effect(row,enter);
  const different=test('>')!==test('>=');
  feedback(different?'أَحْسَنْتَ! أَحَدُ الشَّرْطَيْنِ يَقْبَلُ الْمُسَاوَاةَ وَالْآخَرُ يَرْفُضُهَا.':
    'الْجَوَابُ فِي الْحَالَتَيْنِ «'+(test('>')?'نَعَمْ':'لَا')+'». غَيِّرِ الْمُعَدَّلَ وَحَاوِلْ ثَانِيَةً.',different);
};
$('#guess input').oninput=()=>{
  response.textContent='';
  scene.document.querySelector('[data-test]')?.remove();
};
let op,volume;
function draw(){
  const active=op && volume ? scene.PanelRun.decision(volume,op,20):undefined;
  const diagram=scene.PanelDiagram.decision({capacity:true,blank:!op,active});
  if(op)diagram.querySelector('.decision + text').textContent=op==='<'?'V < 20':'V ≤ 20';
  $('#tank').replaceChildren(document.importNode(diagram,true));
  if(active===undefined)return;
  const input=$('#tank .io + text');
  input.textContent='V = '+volume+' L';
  const fits=volume<=20;
  $('#feedback').dataset.correct=String(active===fits);
  $('#feedback').textContent=volume===20
    ? active?'صَحِيحٌ. تَمْتَلِئُ الْحَاوِيَةُ تَمَامًا دُونَ فَيَضَانٍ.':'رَفَضَ الشَّرْطُ ٢٠ لِتْرًا مَعَ أَنَّهَا تَتَّسِعُ لَهَا. عَدِّلِ الشَّرْطَ.'
    : (fits?'تَكْفِي الْحَاوِيَةُ. ':'لَا تَكْفِي الْحَاوِيَةُ. ')+'يَتَّفِقُ الشَّرْطَانِ هُنَا. جَرِّبْ حَجْمًا آخَرَ.';
  effect($('#tank .selected'),emphasize);
  effect($('#feedback'),enter);
}
for(const button of document.querySelectorAll('.answers button')){
  button.onclick=()=>{
    for(const other of button.parentNode.children)other.setAttribute('aria-pressed',String(other===button));
    if(button.dataset.op)op=button.dataset.op;
    else volume=Number(button.dataset.volume);
    if(!op||!volume)$('#feedback').textContent=op?'اِخْتَرْ حَجْمًا لِتَتَبَّعَ الْمَسَارَ.':'اِخْتَرْ شَرْطًا لِاخْتِبَارِ الْحَجْمِ.';
    draw();
  };
}
function connect(){
  scene.addEventListener('pausechange',update);
  scene.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',syncMotion);
  const form=scene.document.querySelector('#trial');
  form.addEventListener('input',()=>response.textContent='');
  form.addEventListener('submit',()=>{
    const [a,b]=[...form.querySelectorAll('input')].map(field=>field.valueAsNumber);
    const {S,P}=scene.runPanel(a,b,true).memory;
    feedback(S===P?'تَسَاوَى الْعَدَدَانِ. غَيِّرْ بُعْدًا وَاحِدًا.':'اِخْتِبَارٌ كَاشِفٌ! اِخْتَلَفَتِ الْقِيمَتَانِ، لَكِنَّ الشَّاشَةَ كَرَّرَتِ الْمِسَاحَةَ.',S!==P);
  });
  update();
  draw();
}
if(scene.currentPause)connect();
else viewer.addEventListener('load',connect,{once:true});
