const $ = selector => document.querySelector(selector);
const viewer = $('iframe');
const scene = viewer.contentWindow;
const chapters = [...document.querySelectorAll('[data-pause]')];
const number = new Intl.NumberFormat('ar-EG');
const menu = document.querySelector('.mobile-path');
for(const button of chapters) menu.add(new Option(button.querySelector('b').textContent+' · '+button.lastChild.textContent,button.dataset.pause));
menu.add(new Option('٦ · جَرِّبْ بِنَفْسِكَ','practice'));
menu.onchange=()=>{
  if(menu.value==='practice'){
    document.querySelector('#practice').scrollIntoView();
    menu.selectedIndex=chapters.findIndex(el=>el.getAttribute('aria-current')==='step');
  } else scene.goToPause(menu.value);
};



const playerButton=action=>scene.document.querySelector('[data-action="'+action+'"]');
const motion=()=>scene.document.querySelector('#motion');
const playing=new Set();
function stopEffects(){
  for(const animation of playing)animation.cancel();
  playing.clear();
}
function effect(element,frames,duration=320,delay=0){
  if(!element || $('#motion').getAttribute('aria-pressed')!=='true')return;
  const animation=element.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.2,.8,.3,1)'});
  playing.add(animation);
  animation.onfinish=animation.oncancel=()=>playing.delete(animation);
}
const enter=[{opacity:.18,transform:'translateY(9px)'},{opacity:1,transform:'none'}];
const emphasize=[{scale:1},{scale:1.055,offset:.42},{scale:1}];
function syncMotion(){
  if(motion().getAttribute('aria-pressed')!=='true')stopEffects();
  $('#motion').disabled=motion().disabled;
  $('#motion').setAttribute('aria-pressed',motion().getAttribute('aria-pressed'));
}
$('#motion').onclick=()=>{motion().click();syncMotion();};
$('#restart').onclick=()=>playerButton('reset').click();
$('#expand').onclick=()=>document.fullscreenElement ? document.exitFullscreen() : $('.viewer').requestFullscreen();
$('#expand').hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'الخروج من ملء الشاشة':'ملء الشاشة';
  $('#expand').title=label;
  $('#expand').setAttribute('aria-label',label);
  $('#expand path').setAttribute('d',document.fullscreenElement
    ? 'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6'
    : 'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6');
});
$('#back').onclick=()=>playerButton('previous').click();
$('#next').onclick=()=>{
  const {index,total}=scene.currentPause;
  if(index===total-1){
    if(document.fullscreenElement) document.exitFullscreen().then(showPractice);
    else showPractice();
  }
  else playerButton('next').click();
};
function showPractice(){
  $('#practice').scrollIntoView();
  $('#practice h2').focus({preventScroll:true});
}
chapters.forEach(button=>button.onclick=()=>{
  scene.goToPause(button.dataset.pause);
  $('.viewer').scrollIntoView({block:'nearest'});
});

export { $,viewer,scene,chapters,number,stopEffects,effect,enter,emphasize,syncMotion };
