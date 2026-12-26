import type {Route,Routes} from '../editors/diagram-state.ts';

type Edge={id:string;route:Route};
type Wire={d:string;transform?:string;edge?:Edge};

export function isLit(edge:Edge|undefined,routes:Routes|undefined){
  if(!edge||!routes)return false;
  const current=routes.get(edge.id);
  return current===edge.route||current==='increment'&&edge.route==='repeat';
}

/** Measure layout independently of playback. A change of branch can light
 * an existing path without recreating or remeasuring the chart. */
export function measureConnectors(tree:HTMLElement){
  const origin=tree.getBoundingClientRect();
  if(!origin.width||!origin.height)return;
  const paths:Wire[]=[];
  function box(el:Element){
    const r=el.getBoundingClientRect();
    const x=r.left-origin.left,y=r.top-origin.top;
    return {x,y,c:x+r.width/2,m:y+r.height/2,b:y+r.height,r:x+r.width};
  }
  function path(d:string,edge?:Edge){
    paths.push({d,edge});
  }
  function head(x:number,y:number,dir:'down'|'up'|'left'|'right',edge?:Edge){
    const angle={down:0,up:180,left:90,right:-90}[dir];
    paths.push({d:'M-5 -9 L0 0 L5 -9 Z',transform:`translate(${x} ${y}) rotate(${angle})`,edge});
  }
  for(const gap of tree.querySelectorAll('.gap')){
    const {c,y,b}=box(gap);
    const turn=!gap.nextElementSibling;
    path(`M${c} ${y} V${b}`);
    head(c,b-(turn?4:1),'down');
  }
  for(const fork of tree.querySelectorAll<HTMLElement>('.fork')){
    const f=box(fork);
    const split=box(fork.children[0]).y;
    path(`M${f.c} ${f.y} V${split}`);
    for(const lane of fork.children){
      const l=box(lane),label=box(lane.firstElementChild!),last=box(lane.lastElementChild!);
      const edge:Edge={id:fork.dataset.owner!,route:lane===fork.firstElementChild?'then':'else'};
      path(`M${f.c} ${split} H${l.c} V${label.y} M${l.c} ${last.b} V${f.b} H${f.c}`,edge);
      if(Math.abs(l.c-f.c)>26)head((l.c+f.c)/2,split,l.c<f.c?'left':'right',edge);
    }
  }
  for(const loop of tree.querySelectorAll<HTMLElement>('.loop')){
    const outer=box(loop),header=box(loop.children[0]),body=box(loop.children[1]);
    const exit=box(loop.children[0].lastElementChild!);
    const left=outer.x+outer.r-exit.c;
    const id=loop.dataset.loop!;
    const repeat:Edge={id,route:'repeat'},done:Edge={id,route:'exit'};
    path(`M${outer.c} ${outer.y} V${header.y}`);
    path(`M${outer.c} ${body.b} H${left} V${outer.y} H${outer.c}`,repeat);
    head(left,outer.m,'up',repeat);
    head(outer.c-5,outer.y,'right',repeat);
    path(`M${header.c} ${header.m} H${exit.c} V${outer.b} H${outer.c}`,done);
    head(exit.c,(header.m+outer.b)/2,'down',done);
    head(outer.c+5,outer.b,'left',done);
  }
  return {viewBox:`0 0 ${origin.width} ${origin.height}`,paths};
}
