import {useLayoutEffect,useRef,useState} from 'preact/hooks';
import type {ViewState} from '../editors/view-state.ts';
import {locale,ui} from '../i18n/locale.ts';

const min=252;

export function SidebarDivider({state,folded}:{state:ViewState;folded:boolean}){
  const grip=useRef<HTMLDivElement>(null);
  const preferred=useRef<number>();
  const [metrics,setMetrics]=useState({size:min,limit:min,stacked:false});
  const editing=state.mode==='edit'&&!state.phone&&!folded;

  function max(parent:HTMLElement){
    return Math.max(min,Math.min(440,Math.floor(parent.clientWidth*.44)));
  }
  function clamp(parent:HTMLElement,value:number){
    return Math.max(min,Math.min(max(parent),Math.round(value)));
  }
  function refresh(){
    const parent=grip.current?.parentElement;
    if(!parent?.clientWidth)return;
    const stacked=getComputedStyle(parent).display==='grid';
    const limit=max(parent);
    const size=clamp(parent,preferred.current??Math.max(282,parent.clientWidth*.26));
    // Apply the width before the chart controller measures the canvas.
    parent.style.setProperty('--panel-size',`${size}px`);
    setMetrics(old=>old.size===size&&old.limit===limit&&old.stacked===stacked?old:{size,limit,stacked});
  }

  useLayoutEffect(refresh,[state.mode,state.phone,folded]);
  useLayoutEffect(()=>{
    const parent=grip.current?.parentElement;
    if(!parent)return;
    const observer=new ResizeObserver(refresh);
    observer.observe(parent);
    return ()=>observer.disconnect();
  },[]);

  return <div id="resize-tools" ref={grip} role="separator" tabIndex={0}
    aria-controls="sidebar" aria-label={ui.resizeTools} aria-orientation="vertical"
    aria-valuemin={min} aria-valuemax={metrics.limit} aria-valuenow={metrics.size}
    hidden={!editing||metrics.stacked}
    onPointerDown={e=>{
      if(e.button!==0||!e.isPrimary)return;
      e.preventDefault();
      e.currentTarget.focus({preventScroll:true});
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const parent=e.currentTarget.parentElement;
      if(!parent||!e.currentTarget.hasPointerCapture(e.pointerId))return;
      const box=parent.getBoundingClientRect();
      preferred.current=clamp(parent,locale==='ar'?box.right-e.clientX:e.clientX-box.left);
      refresh();
    }}
    onDblClick={()=>{
      preferred.current=undefined;
      refresh();
    }}
    onKeyDown={e=>{
      const parent=e.currentTarget.parentElement;
      if(!parent)return;
      const offset=locale==='ar'?-12:12;
      switch(e.key){
        case 'Home':preferred.current=min;break;
        case 'End':preferred.current=max(parent);break;
        case 'ArrowLeft':preferred.current=clamp(parent,metrics.size-offset);break;
        case 'ArrowRight':preferred.current=clamp(parent,metrics.size+offset);break;
        default:return;
      }
      e.preventDefault();
      refresh();
    }}/>;
}
