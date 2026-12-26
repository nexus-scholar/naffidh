// Use Studio's own commands. Changing the comparison never restarts a run.
(()=>{
  const root=document.documentElement;
  const get=id=>document.getElementById(id);
  get('examples').click();
  const order=root.classList.contains('memory-preview');
  if(order)get('fields').querySelector('select').selectedIndex=1;
  get('ok').click();
  if(!root.classList.contains('panels-preview'))installComparison();
  function installComparison(){
  const comparison=document.createElement('div');
  comparison.id='compare';
  comparison.setAttribute('role','group');
  const buttons=['original','preview'].map(name=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.previewAction=name;
    button.onclick=()=>{
      root.classList.toggle('canvas-preview',name==='preview');
      label();
    };
    comparison.append(button);
    return button;
  });
  function label(){
    const ar=root.lang==='ar';
    comparison.dir=root.dir;
    comparison.setAttribute('aria-label',ar?'مُقَارَنَةُ التَّصْمِيمَيْنِ':'Compare designs');
    buttons[0].textContent=ar?'الْحَالِيُّ':'Current';
    buttons[1].textContent=ar?'الْمُقْتَرَحُ':'Preview';
    buttons.forEach((button,index)=>button.setAttribute('aria-pressed',
      String(root.classList.contains('canvas-preview')===(index===1))));
  }
  label();
  new MutationObserver(label).observe(root,{attributes:true,attributeFilter:['lang']});
  get('canvas').append(comparison);
  }
  if(root.hasAttribute('data-run')||location.hash.endsWith('-run')){
    get('execute').click();
    for(const raw of order?['25','4']:['7']){
      const input=get('inputs').querySelector('input');
      input.value=raw;
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    }
    for(let i=0;i<(order?3:1);i++)get('step').click();
  }
})();
