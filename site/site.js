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
if(demo){
  const frames=JSON.parse(demo.dataset.frames);
  const display=step=>{
    demo.dataset.step=step;
    demo.querySelector('.current').classList.remove('current');
    demo.querySelector('.n'+step).classList.add('current');
    const [x,y,out]=frames[step];
    demo.querySelectorAll('[data-value]').forEach((el,i)=>{el.textContent=frames[step][i]??(i===2?'':'—');});
    demo.querySelector('[data-count]').textContent=step;
    demo.querySelector('.sr').textContent=` X: ${x??'—'}, Y: ${y??'—'}, ${ar?'المخرجات':'Output'}: ${out??'—'}`;
    demo.querySelector('[data-move=prev]').disabled=step===0;
    demo.querySelector('[data-move=next]').disabled=step===frames.length-1;
  };
  demo.addEventListener('click',event=>{
    const move=event.target.closest('button')?.dataset.move;
    if(move)display(move==='reset'?0:Number(demo.dataset.step)+(move==='next'?1:-1));
  });
  display(Number(demo.dataset.step));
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
