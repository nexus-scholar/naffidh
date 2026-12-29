// Adapt the lesson's scene definitions before the original player mounts.
// Keep each prediction beside its feedback instead of a separate answer slide.
(() => {
  const omit = new Set(['origin','mean-correction','analysis-notebook','chart-text','chart-symbols','chart-example']);
  const correction = analysisScenes.find(page=>page.id==='mean-correction');
  window.openingFrames=openingFrames.filter(page=>!omit.has(page.id));
  window.analysisScenes=analysisScenes.filter(page=>!omit.has(page.id));
  window.chartScenes=chartScenes.filter(page=>!omit.has(page.id));
  document.querySelector('#definition h1').textContent='مَا الْخَوَارِزْمِيَّةُ؟';
  const labels={
    definition:'مِنَ التَّجْرِبَةِ إِلَى الْفِكْرَةِ',
    'mean-challenge':'اِخْتَرِ الْحَلَّ',
    'speed-challenge':'اِحْسِبِ السُّرْعَةَ',
    'speed-change-time':'غَيِّرِ الزَّمَنَ',
    'speed-reveal':'قَارِنِ النَّتِيجَتَيْنِ'
  };
  for(const page of openingFrames)if(labels[page.id])page.label=labels[page.id];
  for(const page of analysisScenes){
    const original=page.render;
    const title=page.label;
    page.label=labels[page.id];
    page.render=host=>{
      original.call({label:title},host);
      if(page.id!=='speed-reveal')host.querySelector('.analysis-prompt')?.remove();
      if(page.id!=='mean-challenge')return;
      const answers=document.createElement('div');
      correction.render(answers);
      const reasons=answers.querySelectorAll('li p');
      const status=document.createElement('p');
      status.className='reason';
      status.setAttribute('role','status');
      const list=host.querySelector('.analysis-options');
      list.after(status);
      list.querySelectorAll('li').forEach((card,i)=>{
        const button=document.createElement('button');
        button.type='button';
        button.setAttribute('aria-pressed','false');
        const description=document.createElement('span');
        description.textContent=card.querySelector('p').textContent;
        button.append(card.querySelector('b'),description);
        card.replaceChildren(button);
        button.onclick=()=>{
          list.querySelectorAll('button').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
          status.dataset.correct=String(i===2);
          status.textContent=reasons[i].textContent+(i===2?'':' جَرِّبْ خِيَارًا آخَرَ.');
        };
      });
    };
  }
  const build=chartScenes.filter(page=>page.id.startsWith('chart-'));
  for(const page of build){
    const original=page.render;
    page.render=host=>{
      original(host);
      host.querySelectorAll('.chart-instructions li').forEach((item,i)=>{
        const button=document.createElement('button');
        button.textContent=item.textContent;
        if(build[i]===page)button.setAttribute('aria-current','step');
        item.replaceChildren(button);
        button.onclick=()=>{
          window.goToPause(build[i].id);
          host.querySelectorAll('.chart-instructions button')[i].focus({preventScroll:true});
        };
      });
    };
  }
})();
