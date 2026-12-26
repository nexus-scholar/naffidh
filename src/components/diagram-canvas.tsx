import {useLayoutEffect,useMemo,useRef,useState} from 'preact/hooks';
import {ui,locale} from '../i18n/locale.ts';
import type {Controls,DiagramActions} from '../editors/controls.ts';
import type {DiagramModel} from '../editors/diagram-state.ts';
import type {ViewState} from '../editors/view-state.ts';
import {phoneGestures} from '../integrations/phone.ts';
import {ConnectorLayer} from './connector-layer.tsx';
import {Flowchart} from './diagram.tsx';

const normal={scale:100,ratio:1,fit:false,overview:false};
type Zoom=typeof normal;

/** Fit and pinch need the new dimensions in the same event. Only this hook
 * writes the tree's sizing styles; Preact owns the toolbar and children. */
function useDiagramZoom(model:DiagramModel|undefined,state:ViewState){
  const scroll=useRef<HTMLDivElement>(null),tree=useRef<HTMLDivElement>(null);
  const [zoom,setZoom]=useState(normal);
  const current=useRef(normal);
  const opened=useRef<number>();
  function size(scale:number,ratio=1,overview=false){
    const el=tree.current!;
    el.style.fontSize=`max(13px,${scale*1.08}%)`;
    el.style.zoom=overview?String(ratio):'';
    el.classList.toggle('overview',overview);
  }
  function publish(next:Zoom){
    const old=current.current;
    if(old.scale===next.scale&&old.ratio===next.ratio&&old.fit===next.fit&&old.overview===next.overview)return;
    current.current=next;
    setZoom(next);
  }
  function apply(value:number){
    const scale=Math.max(75,Math.min(180,value));
    size(scale);
    publish({...normal,scale});
  }
  function center(){
    const area=scroll.current!;
    area.scrollLeft=Math.max(0,(area.scrollWidth-area.clientWidth)/2);
  }
  function resize(value:number){
    apply(value);center();
    const selected=tree.current!.querySelector('.selected');
    if(selected)selected.scrollIntoView({block:'nearest',inline:'nearest'});
    else tree.current!.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'center'});
  }
  function fit(){
    const area=scroll.current!,el=tree.current!;
    if(!area.clientWidth||!area.clientHeight)return;
    const fits=()=>el.offsetHeight<=area.clientHeight&&el.offsetWidth<=area.clientWidth;
    let scale=100,ratio=1;
    size(scale);
    while(!fits()&&scale>75){scale-=5;size(scale);}
    // Hiding insertion buttons alone can make the diagram fit at 75%.
    // Keep Resume available even when no further scaling is necessary.
    const overview=!fits();
    if(overview){
      size(scale,1,true);
      ratio=Math.max(.01,Math.min(1,(area.clientHeight-3)/el.offsetHeight,(area.clientWidth-3)/el.offsetWidth));
      size(scale,ratio,true);
    }
    publish({scale,ratio,fit:true,overview});
    area.scrollTop=area.scrollLeft=0;
  }
  useLayoutEffect(()=>{
    if(!model)return;
    if(opened.current!==model.generation){
      opened.current=model.generation;
      apply(100);
      scroll.current!.scrollTop=0;
      center();
    }else if(current.current.overview)apply(100);
    else if(current.current.fit)fit();
  },[model]);
  useLayoutEffect(()=>{
    const area=scroll.current!;
    const observer=new ResizeObserver(()=>{
      if(current.current.fit)fit();
      if(area.clientHeight)area.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
    });
    observer.observe(area);
    return ()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    if(state.phone)return phoneGestures(scroll.current!,()=>current.current.scale,apply);
  },[state.phone]);
  return {scroll,tree,zoom,resize,fit};
}

function ZoomControls({zoom,resize,fit,running}:{
  zoom:Zoom;resize:(scale:number)=>void;fit:()=>void;running:boolean;
}){
  const {scale,ratio}=zoom;
  return <div class="zoom">
    <button id="minus" aria-label={ui.zoomOut} disabled={scale<=75} onClick={()=>resize(scale-10)}>−</button>
    <button id="scale" title={ui.resetZoom} onClick={()=>resize(100)}>{`${Math.round(scale*ratio)}%`}</button>
    <button id="plus" aria-label={ui.zoomIn} disabled={scale>=180} onClick={()=>resize(scale+10)}>+</button>
    <button id="fit" aria-pressed={zoom.fit} onClick={fit}>{ui.fit}</button>
    <button id="resume-edit" class="primary" hidden={running||!zoom.overview} onClick={()=>resize(100)}>{ui.resume}</button>
  </div>;
}

export function DiagramCanvas({state,controls,actions}:{state:ViewState;controls:Controls;actions:DiagramActions}){
  const {diagram:model,selectedId,playback}=controls;
  const running=state.mode==='run',visible=state.view!=='source';
  const {scroll,tree,zoom,resize,fit}=useDiagramZoom(model,state);
  // Unrelated updates (a dialog opening, a checkpoint, or a toolbar change)
  // need neither a chart traversal nor new connector geometry.
  const content=useMemo(()=>model&&<Flowchart key={model.generation} model={model} actions={actions} running={running}
    selectedId={selectedId} playback={playback}/>,[model,actions,running,selectedId,playback,locale]);
  return <div id="canvas" dir="ltr" hidden={!visible}>
    <ZoomControls zoom={zoom} resize={resize} fit={fit} running={running}/>
    <div id="scroll" ref={scroll}>
      <div id="tree" ref={tree} inert={state.mode==='source'} onClickCapture={event=>{
        if(!running&&zoom.overview&&
          event.target instanceof Element&&event.target.closest('.node'))resize(100);
      }}>
        {model&&<ConnectorLayer model={model} routes={playback?.routes} visible={visible} running={running} zoom={zoom.ratio}/>}
        {content}
      </div>
    </div>
  </div>;
}
