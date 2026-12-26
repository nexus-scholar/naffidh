import {useLayoutEffect,useMemo,useRef,useState} from 'preact/hooks';
import type {DiagramModel,Routes} from '../editors/diagram-state.ts';
import {isLit,measureConnectors} from '../visuals/connectors.ts';

export function ConnectorLayer({model,routes,visible,running,zoom}:{
  model:DiagramModel;routes?:Routes;visible:boolean;running:boolean;zoom:number;
}){
  const ref=useRef<SVGSVGElement>(null);
  const [geometry,setGeometry]=useState<ReturnType<typeof measureConnectors>>();
  useLayoutEffect(()=>{
    const tree=ref.current?.parentElement;
    if(!tree||!visible)return;
    const paint=()=>{
      const next=measureConnectors(tree);
      if(next)setGeometry(next);
    };
    const observer=new ResizeObserver(paint);
    observer.observe(tree);
    for(const item of tree.querySelectorAll('.node,.lane,.loop,.gap'))observer.observe(item);
    // A reorder can move every branch without changing the tree's size.
    // CSS zoom also changes client rectangles without resizing the boxes.
    const frame=requestAnimationFrame(paint);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();};
  },[model,visible,running,zoom]);

  const paths=useMemo(()=>geometry?.paths.map(({d,edge,transform},index)=>{
    const lit=isLit(edge,routes);
    const classes=transform?(lit?'lit head':'head'):lit?'lit':undefined;
    return <path key={index} d={d} transform={transform} class={classes}/>;
  }),[geometry,routes]);
  return <svg ref={ref} class="wires" aria-hidden="true" viewBox={geometry?.viewBox}>{paths}</svg>;
}
