import { $,viewer,scene,chapters,number,stopEffects,effect,enter,emphasize,syncMotion } from './viewer.js';
import {decode, compile, run, frame} from '../../engine.js';

const cues = {
  observe:'دَخَلَ الْعَدَدُ ٣ وَخَرَجَ ٦. هَلْ تَكْفِي تَجْرِبَةٌ وَاحِدَةٌ لِمَعْرِفَةِ الْقَاعِدَةِ؟ اِضْغَطْ «التَّالِي» لِتَرَى تَجْرِبَةً أُخْرَى.',
  compare:'هَلْ تُفَسِّرُ قَاعِدَتُكَ النَّتِيجَتَيْنِ مَعًا؟',
  generalize:'صِفِ الْعَمَلِيَّةَ الَّتِي تَصْلُحُ لِلْأَعْدَادِ الثَّلَاثَةِ.',
  predict:'غَيِّرِ الْعَدَدَ فِي خَانَةِ الْمُدْخَلِ وَجَرِّبْ قَاعِدَتَكَ.',
  reveal:'الصُّنْدُوقُ يُضَاعِفُ الْعَدَدَ. اِخْتَرْ «تَجْرِبَةٌ أُخْرَى» لِتَخْتَبِرَ الصِّفْرَ أَوْ عَدَدًا سَالِبًا.',
  open:'رَاقِبِ الْخَانَتَيْنِ. أَيُّهُمَا سَتَمْتَلِئُ أَوَّلًا؟',
  read:'أَيْنَ حُفِظَ الْعَدَدُ الَّذِي اخْتَرْتَهُ؟',
  compute:'هَلْ ظَهَرَتِ النَّتِيجَةُ خَارِجَ الصُّنْدُوقِ أَمْ بَقِيَتْ فِي الذَّاكِرَةِ؟',
  write:'اِرْجِعْ خُطْوَةً وَاحِدَةً. مَا الَّذِي اخْتَفَى؟ وَمَا الَّذِي بَقِيَ؟',
  definition:'فِي الصُّنْدُوقِ ثَلَاثُ خُطُوَاتٍ: قِرَاءَةٌ، ثُمَّ حِسَابٌ، ثُمَّ عَرْضٌ. هَلْ يَصْلُحُ أَنْ نَعْرِضَ النَّتِيجَةَ قَبْلَ حِسَابِهَا؟',
  'mean-challenge':'اِضْغَطْ عَلَى أَحَدِ الْحُلُولِ لِتَرَى مَا يَحْدُثُ عِنْدَ تَنْفِيذِهِ.',
  'speed-challenge':'مَا السُّرْعَةُ بِالْمِتْرِ فِي الثَّانِيَةِ؟ اِقْسِمْ ١٢٠ عَلَى ١٥.',
  'speed-change-time':'بَقِيَتِ الْمَسَافَةُ نَفْسُهَا. كَمْ مِتْرًا يَقْطَعُ الْجِسْمُ فِي الثَّانِيَةِ عِنْدَمَا يَسْتَغْرِقُ ٢٠ ثَانِيَةً؟',
  'speed-reveal':'الْمُدْخَلَانِ هُمَا الْمَسَافَةُ D وَالزَّمَنُ T. الْمُعَالَجَةُ هِيَ الْقِسْمَةُ، وَالْمُخْرَجُ هُوَ السُّرْعَةُ V.',
  'chart-start':'هَذَا مُخَطَّطٌ انْسِيَابِيٌّ. تَدُلُّ الْأَسْهُمُ عَلَى تَرْتِيبِ الْخُطُوَاتِ. اِخْتَرْ تَعْلِيمَةً لِتَرَى رَمْزَهَا.',
  'chart-distance':'تَعْنِي Read قِرَاءَةَ قِيمَةٍ. نَحْتَاجُ إِلَى الْمَسَافَةِ، فَمَا الْقِيمَةُ الثَّانِيَةُ؟',
  'chart-time':'نَقْرَأُ الزَّمَنَ فِي T. هَلْ نَسْتَخْدِمُ الشَّكْلَ نَفْسَهُ لِلْحِسَابِ؟',
  'chart-calculate':'نَقْسِمُ الْمَسَافَةَ عَلَى الزَّمَنِ. يَعْنِي السَّهْمُ دَاخِلَ الْمُسْتَطِيلِ أَنَّنَا نَحْفَظُ النَّاتِجَ فِي V.',
  'chart-display':'تَعْنِي Write عَرْضَ الْقِيمَةِ. نَسْتَعْمِلُ مُتَوَازِيَ الْأَضْلَاعِ لِلْقِرَاءَةِ وَالْعَرْضِ.',
  'chart-end':'مِنَ الْبِدَايَةِ إِلَى النِّهَايَةِ، مَا الْخُطْوَةُ الَّتِي تَجْعَلُ السُّرْعَةَ مَرْئِيَّةً؟',
  'trace-start':'سَنُجَرِّبُ الْمُخَطَّطَ بِمَسَافَةِ ١٢٠ مِتْرًا وَزَمَنِ ١٥ ثَانِيَةً. الشَّرْطَةُ تَعْنِي أَنَّ الْخَانَةَ فَارِغَةٌ.',
  'trace-distance':'أَصْبَحَتِ الْمَسَافَةُ فِي D. أَيُّ خَانَةٍ سَتَسْتَقْبِلُ الزَّمَنَ؟',
  'trace-time':'صَارَتِ الْقِيمَتَانِ فِي الذَّاكِرَةِ. تَوَقَّعْ قِيمَةَ V قَبْلَ الْحِسَابِ.',
  'trace-calculation':'قِيمَةُ V هِيَ ٨. لِمَاذَا لَا تَزَالُ شَاشَةُ الْإِخْرَاجِ فَارِغَةً؟',
  'trace-output':'ظَهَرَ الْعَدَدُ ٨ وَبَقِيَ فِي الذَّاكِرَةِ. جَرِّبِ الْآنَ مَسَافَةً مُخْتَلِفَةً بِنَفْسِكَ.'
};
const times={'speed-challenge':15,'speed-change-time':20};
function illustrate(id){
  const doc=scene.document;
  const find=selector=>doc.querySelector(selector);
  stopEffects();
  if(id==='mean-challenge'){
    doc.querySelectorAll('.analysis-options button').forEach((button,i)=>effect(button,enter,280,i*55));
  }else if(id.startsWith('speed-')){
    const cards=doc.querySelectorAll('.analysis-readings li');
    if(id==='speed-reveal'){
      cards.forEach((card,i)=>effect(card.querySelector('bdi'),enter,340,i*190));
    }else effect(cards[cards.length-1],enter);
  }else if(id.startsWith('chart-')){
    const step=find('.chart-flow-step:last-child');
    effect(step?.querySelector('.chart-arrow'),[{scale:'1 0'},{scale:'1 1'}],160);
    effect(step?.querySelector('.chart-shape'),enter,300,110);
  }else if(id.startsWith('trace-')){
    const current=find('.chart-shape[aria-current="step"]');
    effect(current,emphasize,350);
    effect(find('.cell.changed .cell-value'),enter,300,210);
    effect(find('.studio-monitor.writing output'),enter,300,220);
  }
}
function update(){
  const {id,index,total}=scene.currentPause;
  const moved=viewer.dataset.step && viewer.dataset.step!==id;
  viewer.dataset.step=id;
  if(moved && !document.fullscreenElement){
    const box=$('.viewer').getBoundingClientRect();
    if(box.top<0 || box.bottom>innerHeight){
      $('.viewer').scrollIntoView({block:box.height>innerHeight?'start':'nearest'});
    }
  }
  scene.document.body.dataset.step=id;
  $('#phase').textContent=scene.document.querySelector('#mode').textContent;
  $('#back').disabled=index===0;
  $('#next span').textContent=index===total-1?'جَرِّبْ بِنَفْسِكَ':({
    predict:'اِكْشِفِ النَّتِيجَةَ',reveal:'اِفْتَحِ الصُّنْدُوقَ',compute:'اِعْرِضِ النَّتِيجَةَ',
    'chart-end':'تَتَبَّعِ التَّنْفِيذَ', 'speed-change-time':'قَارِنِ النَّتِيجَتَيْنِ',
    'speed-reveal':'اِرْسُمِ الْمُخَطَّطَ','mean-challenge':'اِحْسِبِ السُّرْعَةَ',
    generalize:'اِخْتَبِرْ قَاعِدَتَكَ',definition:'اِخْتَرِ الْحَلَّ'
  }[id] || 'التَّالِي');
  syncMotion();
  const ids=[...scene.openingFrames,...scene.analysisScenes,...scene.chartScenes].map(item=>item.id);
  const active=chapters.findLastIndex(button=>ids.indexOf(button.dataset.pause)<=index);
  document.querySelector('.mobile-path').selectedIndex=active;
  chapters.forEach((button,i)=>button.setAttribute('aria-current',i===active?'step':'false'));
  $('.coach strong').textContent=(id==='predict'||times[id]||id==='mean-challenge')?'جَرِّبْ':active===3?'دَلِيلُ الْقِرَاءَةِ':'فَكِّرْ قَلِيلًا';
  const words=cues[id].split(/([A-Za-z]+)/);
  $('#cue').replaceChildren(...words.map((word,i)=>{
    if(i%2===0)return word;
    const symbol=document.createElement('bdi');
    symbol.dir='ltr';
    symbol.textContent=word;
    return symbol;
  }));
  $('#guess').hidden=id!=='predict'&&!times[id];
  $('#guess span').textContent=times[id]?'السُّرْعَةُ (م/ث)':'تَوَقُّعُكَ';
  $('#guess').reset();
  delete $('#guess p').dataset.correct;
  $('#guess p').textContent='';
  $('#position').textContent=number.format(index+1)+' مِنْ '+number.format(total);
  $('progress').max=total;
  $('progress').value=index+1;
  if(moved)illustrate(id);
}
function connect(){
  scene.addEventListener('pausechange',update);
  scene.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',syncMotion);
  scene.document.addEventListener('click',event=>{
    if(event.target.closest('.analysis-options button'))effect(scene.document.querySelector('.reason'),enter);
  });
  update();
}
if(scene.currentPause) connect();
else viewer.addEventListener('load',connect,{once:true});
$('#guess').onsubmit=event=>{
  event.preventDefault();
  const {id,trial}=scene.currentPause;
  const raw=$('#guess input').value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace('−','-').replace('٫','.');
  const hint=$('#guess p');
  if(!/^-?[0-9]+([.][0-9]+)?$/.test(raw)){
    hint.textContent='أَدْخِلْ عَدَدًا لِلتَّحَقُّقِ.';
    return;
  }
  const time=times[id];
  const answer=time?scene.LessonRun.speed(120,time).at(-1).output:scene.DoubleExperiment.trace(trial).at(-1).display;
  const correct=Number(raw)===Number(answer);
  hint.dataset.correct=String(correct);
  effect(hint,enter);
  hint.textContent=time
    ? correct?'صَحِيحٌ! السُّرْعَةُ '+number.format(answer)+' م/ث.':'حَاوِلْ ثَانِيَةً. مَا الْعَدَدُ الَّذِي إِذَا ضَرَبْتَهُ فِي '+number.format(time)+' حَصَلْتَ عَلَى ١٢٠؟'
    : correct?'صَحِيحٌ! اِكْشِفِ النَّتِيجَةَ لِتُقَارِنَهَا بِتَوَقُّعِكَ.':'حَاوِلْ مَرَّةً أُخْرَى. جَرِّبْ جَمْعَ الْعَدَدِ إِلَى نَفْسِهِ.';
};
$('#guess input').oninput=()=>$('#guess p').textContent='';
const project=decode(await (await fetch('Speed.flow')).text());
const {program}=compile(project,'ar');
const trace=run(program,[90,15]);
let printed=false;
function paint(){
  const {memory,output}=frame(program,trace,printed?4:3);
  $('#memory').textContent=Object.entries(memory).map(([key,value])=>key+' = '+value).join('   ');
  $('#display').textContent=$('.machine').dataset.pending==='true'?'؟':output.join(' ')||'—';
  $('.machine pre').innerHTML=['READ(D)','READ(T)','V ← D / T','WRITE(V)'].map((line,i)=>
    i===(printed?3:2)?'<mark>'+line+'</mark>':line).join('\n');
  $('#execute').textContent=printed?'اِرْجِعْ إِلَى الْحِسَابِ':'نَفِّذْ تَعْلِيمَةَ الْعَرْضِ';
}
paint();
$('#execute').onclick=()=>{
  $('.machine').dataset.pending='false';
  printed=!printed;
  paint();
  effect($('.machine mark'),emphasize);
  effect(printed?$('#display'):$('#memory'),enter,300,140);
  $('#feedback').textContent=printed?'ظَهَرَ الْعَدَدُ ٦ عَلَى الشَّاشَةِ. بَقِيَتْ قِيمَةُ V فِي الذَّاكِرَةِ كَمَا هِيَ.':'عُدْنَا إِلَى مَا قَبْلَ الْعَرْضِ. الشَّرْطَةُ تَعْنِي أَنَّ الشَّاشَةَ فَارِغَةٌ.';
};
document.querySelectorAll('[data-answer]').forEach(button=>button.onclick=()=>{
  $('.machine').dataset.pending=button.dataset.answer==='empty'?'false':'true';
  printed=false;
  paint();
  for(const option of document.querySelectorAll('[data-answer]')){
    option.setAttribute('aria-pressed',String(button===option));
  }
  effect($('#feedback'),enter);
  $('#feedback').dataset.correct=String(button.dataset.answer==='empty');
  $('#feedback').textContent=button.dataset.answer==='empty'
    ? 'أَحْسَنْتَ! حُفِظَتِ السُّرْعَةُ فِي الذَّاكِرَةِ. نَفِّذْ تَعْلِيمَةَ الْعَرْضِ لِتَرَى النَّتِيجَةَ.'
    : 'حِسَابُكَ صَحِيحٌ. لَكِنْ أَيْنَ يَقَعُ الْعَدَدُ ٦ قَبْلَ تَنْفِيذِ تَعْلِيمَةِ الْعَرْضِ؟';
});
