(() => {
  'use strict';

  const square = [4, 4];
  const rectangle = [3, 5];
  const pauses = [
    {
      mode: 'أُلَاحِظُ', size: square,
      title: 'وَجْهُ اللَّوْحِ وَحَافَتُهُ',
      caption: "غِشَاءٌ لِوَجْهِ اللَّوْحِ وَشَرِيطٌ لِحَافَتِهِ."
    },
    {
      mode: 'أَتَسَاءَلُ', size: square, screen: true,
      title: 'مُخْرَجَانِ مُتَسَاوِيَانِ'
    },
    {
      mode: 'أُجَرِّبُ', size: [3, 6], trial: true,
      title: 'اِخْتَبِرْ بُعْدَيْنِ مِنِ اخْتِيَارِكَ',
      caption: "بُعْدَانِ صَحِيحَانِ مِنْ ١ إِلَى ١٢."
    },
    {
      mode: 'أَتَوَقَّعُ', size: rectangle,
      title: 'اُكْتُبْ تَوَقُّعَيْنِ قَبْلَ التَّشْغِيلِ',
      caption: "الِاحْتِمَالُ الْأَوَّلُ: الْمِسَاحَةُ ثُمَّ الْمُحِيطُ. الثَّانِي: الْمِسَاحَةُ مَرَّتَيْنِ."
    },
    {
      mode: 'أُقَارِنُ', size: rectangle, screen: true,
      title: 'نَتِيجَةُ الِاخْتِبَارِ'
    },
    {
      mode: 'أَفْحَصُ', size: rectangle, screen: true, memory: true,
      title: 'قَارِنِ الذَّاكِرَةَ بِالشَّاشَةِ'
    },
    {
      mode: 'أُصَحِّحُ', size: rectangle, screen: true, memory: true, writes: true,
      title: 'صَحِّحْ تَعْلِيمَةً وَاحِدَةً'
    },
    {
      mode: 'أَتَحَقَّقُ', size: rectangle, screen: true, memory: true, writes: true, fixed: true,
      title: 'الْمِسَاحَةُ أَوَّلًا ثُمَّ الْمُحِيطُ'
    },
    {
      mode: 'أَرْسُمُ', size: rectangle, draw: true,
      title: 'مِنَ الِاخْتِبَارِ إِلَى الْمُخَطَّطِ',
      caption: "اُرْسُمْ وَحْدَكَ مُخَطَّطًا يَقْرَأُ بُعْدَيْنِ مُوجَبَيْنِ وَيَعْرِضُ الْمِسَاحَةَ ثُمَّ الْمُحِيطَ. أَشِرْ إِلَى مَوْضِعِ كُلِّ عَرْضٍ."
    }
  ];

  const get = id => document.getElementById(id);
  const chapters = new Map([[0, 'تَجْرِبَةُ اللَّوْحِ']]);
  for (const group of window.panelActivities) {
    chapters.set(pauses.length, group.title);
    pauses.push(...group.pages);
  }
// Inserted in the local copy after the course builds its pause list.
const selected=[
  [0,'panel'],[1,'square'],[2,'trial'],[3,'predict'],[4,'result'],
  [5,'inspect'],[6,'repair'],[7,'fixed'],
  [10,'link'],[12,'stored'],[13,'transfer'],[14,'first'],[15,'second'],
  [16,'messages'],[18,'boundary'],[20,'decision'],[22,'equal'],
  [24,'repeat'],[25,'two'],[26,'four'],[27,'stop']
];
const adapted=selected.map(([source,id])=>({...pauses[source],id}));
pauses.splice(0,pauses.length,...adapted);
chapters.clear();
const labels={panel:'تَجْرِبَةُ اللَّوْحِ',inspect:'تَصْحِيحُ الْعَرْضِ',link:'الرَّبْطُ',messages:'الْقَرَارُ',repeat:'التَّكْرَارُ'};
const titles={
  predict:'مَاذَا تَتَوَقَّعُ لِلَوْحٍ أَبْعَادُهُ ٣ وَ٥؟',
  messages:'مَاذَا سَتَعْرِضُ الشَّاشَةُ؟',equal:'غَيِّرِ الْمُعَدَّلَ وَرَاقِبِ الْمَسَارَ',
  link:'أَيْنَ نُوَاصِلُ الْمَسَارَ؟',decision:'كَيْفَ نَخْتَارُ فَرْعًا وَاحِدًا؟',
  two:'الِاخْتِبَارُ الْأَوَّلُ',four:'نَعُودُ إِلَى الشَّرْطِ',stop:'مَتَى نَخْرُجُ مِنَ الْحَلْقَةِ؟'
};
for(const [i,pause] of pauses.entries()){
  if(labels[pause.id])chapters.set(i,labels[pause.id]);
  if(titles[pause.id])pause.title=titles[pause.id];
  if(['two','four','stop'].includes(pause.id))pause.mode='أَتَتَبَّعُ';
  if(pause.id==='decision')pause.mode='أَفْهَمُ';
  if(pause.id==='predict')pause.caption='';
}
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let enabled=true;
function motionEnabled(){return enabled&&!preference.matches}
function sync(){
  get('motion').disabled=preference.matches;
  get('motion').setAttribute('aria-pressed',String(motionEnabled()));
  document.body.classList.toggle('still',!motionEnabled());
  if(!motionEnabled())document.getAnimations().forEach(a=>a.cancel());
}
get('motion').onclick=()=>{enabled=!enabled;sync()};
preference.addEventListener('change',sync);
sync();
window.goToPause=id=>{
  const at=pauses.findIndex(p=>p.id===id);
  if(at<0)throw Error('Unknown flowchart step '+id);
  show(at);
};
function formula(text){
  const node=document.createElement('bdi');
  node.dir='ltr';
  node.textContent=text;
  return node;
}
function report(pause){
  document.body.dataset.step=pause.id;
  if(pause.id==='decision'){
    document.querySelector('.notes p:last-child').replaceChildren('نَسْتَعْمِلُ ',formula('M ≥ 10'),' لِأَنَّ الْمُعَدَّلَ ١٠ يَكْفِي لِلنَّجَاحِ.');
  }
  if(pause.id==='boundary'){
    const notes=document.querySelector('.notes');
    notes.querySelectorAll('p')[1].replaceChildren(formula('M > 10'),' يَعْنِي أَكْبَرَ مِنْ ١٠، أَمَّا ',formula('M ≥ 10'),' فَيَقْبَلُ الْمُسَاوَاةَ أَيْضًا.');
  }
  if(pause.id==='repeat'){
    document.querySelector('.notes p').textContent='يَسْجُلُ جِهَازٌ قِيَاسًا كُلَّ ثَانِيَتَيْنِ لِمُدَّةِ ٦ ثَوَانٍ. نَبْدَأُ عِنْدَ الثَّانِيَةِ ٢. نَرْمُزُ لِوَقْتِ الْقِيَاسِ بِالْحَرْفِ N.';
  }
  if(pause.id==='link'){
    const notes=document.querySelector('.notes');
    notes.firstChild.textContent='لَا يَتَّسِعُ عَمُودٌ وَاحِدٌ لِلْمُخَطَّطِ. نَنْتَقِلُ مِنَ الدَّائِرَةِ السُّفْلَى إِلَى دَائِرَةٍ تَحْمِلُ الرَّقْمَ نَفْسَهُ فِي الْعَمُودِ الْآخَرِ.';
    notes.lastChild.remove();
  }
  window.currentPause={index,total:pauses.length,id:pause.id};
  window.dispatchEvent(new Event('pausechange'));
}

  for (const [start, title] of chapters) get('chapter').add(new Option(title, start));
  get('chapter').onchange = () => show(Number(get('chapter').value));
  let index = 0;
  let player;

  function show(next) {
    index = next;
    const pause = pauses[index];
    get('trial').hidden = !pause.trial;
    if (pause.trial) get('trial').reset();
    get('chapter').value = [...chapters.keys()].filter(start => start <= index).at(-1);
    for (const id of ['mode', 'title']) get(id).textContent = pause[id];
    get('caption').textContent = pause.caption || '';
    get('caption').hidden = !pause.caption;
    document.querySelector('.experiment').hidden = Boolean(pause.render);
    get('board').hidden = !pause.render;
    get('board').replaceChildren();
    document.querySelector('.inspection').hidden = !pause.memory;
    get('screen').replaceChildren();
    get('screen-hint').textContent = '';
    for (const id of ['memory', 'writes']) {
      get(id).hidden = !pause[id];
      if (id === 'memory') get(id).replaceChildren();
      else get(id).lastElementChild.textContent = '';
    }
    if (pause.render) pause.render(get('board'));
    else showPanel(pause);
    document.querySelector('main').scrollTop = 0;
    window.scrollTo(0, 0);
    player?.updateNavigation(); report(pause);
  }

  get('trial').oninput = () => {
    if (!pauses[index].trial) return;
    if (get('trial').checkValidity()) showTrial(false);
    else {
      clearResults();
      get('panel').style.visibility = 'hidden';
    }
  };
  get('trial').onsubmit = event => {
    event.preventDefault();
    if (pauses[index].trial) showTrial(true);
  };
  function showTrial(screen) {
    showPanel({ size: [get('a').valueAsNumber, get('b').valueAsNumber], screen });
  }

  function clearResults() {
    get('area').textContent = '';
    get('perimeter').textContent = '';
    get('screen').replaceChildren(studioMonitor([]));
    get('screen-hint').textContent = '';
  }

  function showPanel(pause) {
    const [a, b] = pause.size;
    const panel = get('panel');
    panel.style.visibility = '';
    panel.style.setProperty('--scale', Math.min(1, b / a));
    panel.getAnimations().forEach(animation => animation.cancel());
    if (motionEnabled() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.animate([{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}], 450);
      panel.animate([
        { borderColor: 'transparent' },
        { borderTopColor: '#916522', offset: .25 },
        { borderRightColor: '#916522', offset: .5 },
        { borderBottomColor: '#916522', offset: .75 },
        { borderColor: '#916522' }
      ], { delay: 450, duration: 900, fill: 'backwards' });
    }
    panel.style.aspectRatio = `${a} / ${b}`;
    panel.style.setProperty('--cell-width', `${100 / a}%`);
    panel.style.setProperty('--cell-height', `${100 / b}%`);
    get('width').textContent = `A = ${a} cm`;
    get('height').textContent = `B = ${b} cm`;
    if (!pause.screen) {
      clearResults();
    } else {
      const { memory, output } = runPanel(a, b, !pause.fixed);
      // Independent geometry is the specification. Never label the faulty second write as P.
      get('area').textContent = ' = '+a*b+' cm²';
      get('perimeter').textContent = ' = '+2*(a+b)+' cm';
      get('screen').replaceChildren(studioMonitor(output));
      get('screen-hint').textContent = 'كُلُّ سَطْرٍ نَتِيجَةُ تَعْلِيمَةِ عَرْضٍ وَاحِدَةٍ.';
      if (pause.memory) get('memory').append(studioMemory({S:memory.S,P:memory.P}));
      if (pause.writes) get('writes').lastElementChild.textContent = `Write(S) → Write(${pause.fixed ? 'P' : 'S'})`;
    }
  }

  player = Studio.mount(document.querySelector('main'), { reset: () => show(0) }, {
    mode: 'interactive',
    navigation: {
      getState: () => ({
        current: index + 1, total: pauses.length, canPrevious: index > 0, canNext:index<pauses.length-1,
        previousLabel: 'رُجُوعٌ', nextLabel:'التَّالِي'
      }),
      previous: () => show(index - 1),
      next: () => show(Math.min(index+1,pauses.length-1))
    },
    labels: {
      reset: 'مِنَ الْبِدَايَةِ', fullscreen: 'مِلْءُ الشَّاشَةِ',
      exitFullscreen: 'خُرُوجٌ مِنْ مِلْءِ الشَّاشَةِ', controls: 'أَزْرَارُ التَّحَكُّمِ'
    }
  });
  show(0);
})();
