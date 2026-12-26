/** Keep scrolling native for one finger. Take ownership of two-finger gestures
 * only within the diagram. Anchor the same relative point under the fingers. */
export function phoneGestures(area:HTMLElement,scale:()=>number,zoom:(n:number)=>void){
  const controller=new AbortController();
  const {signal}=controller;
  let start:{distance:number;scale:number;x:number;y:number}|undefined;
  function points(touches:TouchList){
    const [a,b]=[touches[0],touches[1]],box=area.getBoundingClientRect();
    return {distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
      x:(a.clientX+b.clientX)/2-box.left,y:(a.clientY+b.clientY)/2-box.top};
  }
  area.addEventListener('touchstart',e=>{
    if(e.touches.length!==2){start=undefined;return;}
    if(e.cancelable)e.preventDefault();
    const p=points(e.touches);
    start={distance:p.distance,scale:scale(),x:(area.scrollLeft+p.x)/area.scrollWidth,
      y:(area.scrollTop+p.y)/area.scrollHeight};
  },{passive:false,signal});
  area.addEventListener('touchmove',e=>{
    if(!start||e.touches.length!==2)return;
    if(e.cancelable)e.preventDefault();
    const p=points(e.touches);
    const next=Math.round(start.scale*p.distance/start.distance);
    if(next!==scale())zoom(next);
    area.scrollLeft=start.x*area.scrollWidth-p.x;
    area.scrollTop=start.y*area.scrollHeight-p.y;
  },{passive:false,signal});
  for(const event of ['touchend','touchcancel'])area.addEventListener(event,()=>{start=undefined;},{signal});
  return ()=>controller.abort();
}
