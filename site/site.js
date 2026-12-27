const ar=document.documentElement.lang==='ar';
const toggle=document.querySelector('.toggle');
const nav=document.querySelector('nav');
function menu(open){
  toggle.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('open',open);
}
toggle.addEventListener('click',()=>menu(!nav.classList.contains('open')));
document.addEventListener('click',e=>{if(!toggle.contains(e.target))menu(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('open')){menu(false); toggle.focus();}
});
const language=document.querySelector('.language');
const other=language.href;
function syncLinks(){
  language.href=other+location.hash;
  if(!document.querySelector('.hero'))return;
  for(const link of nav.querySelectorAll('a')){
    if(link.hash===location.hash&&link.pathname===location.pathname)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
}
syncLinks();
window.addEventListener('hashchange',syncLinks);
for(const link of document.querySelectorAll('[data-studio]')){
  const choose=()=>{
    try{localStorage.setItem('flow-algo-studio.language',document.documentElement.lang);}catch{}
  };
  link.addEventListener('click',choose);
  link.addEventListener('auxclick',choose);
}

const demo=document.querySelector('.demo');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(demo){
  const frames=JSON.parse(demo.dataset.frames);
  const play=demo.querySelector('[data-move=play]');
  let playing=!!demo.closest('.hero')&&!reduced.matches;
  let visible=false,timer;
  const display=step=>{
    demo.dataset.step=step;
    demo.querySelector('.current').classList.remove('current');
    demo.querySelector('.n'+step).classList.add('current');
    const [x,y,out]=frames[step];
    demo.querySelectorAll('[data-value]').forEach((el,i)=>{
      const value=String(frames[step][i]??(i===2?'':'—'));
      if(value!==el.textContent){
        el.textContent=value;
        if(!reduced.matches)el.animate([{scale:'.85'},{scale:'1.22'},{scale:'1'}],350);
      }
    });
    demo.querySelector('[data-count]').textContent=step;
    demo.querySelector('.sr').textContent=` X: ${x??'—'}, Y: ${y??'—'}, ${ar?'المخرجات':'Output'}: ${out??'—'}`;
    demo.querySelector('[data-move=prev]').disabled=step===0;
    demo.querySelector('[data-move=next]').disabled=step===frames.length-1;
  };
  function schedule(){
    clearTimeout(timer);
    demo.classList.toggle('playing',playing);
    play.title=playing?(ar?'إيقاف مؤقّت':'Pause'):(ar?'تشغيل':'Play');
    play.setAttribute('aria-label',play.title);
    demo.querySelector('[aria-live]').setAttribute('aria-live',playing?'off':'polite');
    if(!playing||!visible||document.hidden)return;
    const step=Number(demo.dataset.step);
    timer=setTimeout(()=>{
      display((step+1)%frames.length);
      schedule();
    },[1000,1550,2350,2200][step]);
  }
  demo.addEventListener('click',event=>{
    const move=event.target.closest('button')?.dataset.move;
    if(!move)return;
    playing=move==='play'&&!playing;
    schedule();
    if(move!=='play')display(move==='reset'?0:Number(demo.dataset.step)+(move==='next'?1:-1));
  });
  reduced.addEventListener('change',()=>{playing=false;schedule();});
  document.addEventListener('visibilitychange',schedule);
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.25;
    schedule();
  },{threshold:.25}).observe(demo);
  schedule();
  display(Number(demo.dataset.step));
}

// Keep the page readable before the observer runs and when scripting is disabled.
if(!reduced.matches&&'IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      target.classList.add('arrive');
      observer.unobserve(target);
    }
  });
  document.querySelectorAll('article,.mini-code,.band h2,.walkthrough li,.route').forEach(el=>observer.observe(el));
}
const topics=[...document.querySelectorAll('.toc a:not([href="#main"])')];
if(topics.length){
  const sections=topics.map(link=>document.getElementById(link.hash.slice(1)));
  function currentTopic(){
    const index=sections.findLastIndex(el=>el.getBoundingClientRect().top<innerHeight*.32);
    topics.forEach((link,i)=>{
      if(i===index)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',currentTopic,{passive:true});
  currentTopic();
}
for(const button of document.querySelectorAll('.copy-code')){
  button.addEventListener('click',async()=>{
    const label=button.querySelector('span');
    const code=button.parentElement.nextElementSibling;
    try{
      await navigator.clipboard.writeText(code.textContent);
      label.textContent=ar?'تمّ النسخ':'Copied';
    }catch{
      window.getSelection().selectAllChildren(code);
      label.textContent=ar?'انسخ يدويًا':'Copy manually';
    }
    setTimeout(()=>label.textContent=ar?'نسخ':'Copy',2000);
  });
}
