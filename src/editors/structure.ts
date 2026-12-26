/** Preorder keeps existing selection indices. A scope names its immediate owner and arm. */
export type Block = {
  id: string;
  kind: 'read' | 'assign' | 'write' | 'if' | 'while' | 'for';
  target: string;
  expression: string;
  scope?: string;
  upper?: string;
};
export const arm=(id:string,side:'then'|'else'|'body')=>`${id}:${side}`;
export const loop=(b:Block)=>b.kind==='for'||b.kind==='while';

export function outline(blocks:readonly Block[]){
  const children=new Map<string,number[]>();
  const ends:number[]=[];
  const ids=new Set<string>();
  let cursor=0;
  function read(scope:string,depth:number){
    const indices:number[]=[];
    children.set(scope,indices);
    while(cursor<blocks.length&&(blocks[cursor].scope??'')===scope){
      const i=cursor++,b=blocks[i];
      if(ids.has(b.id)||!b.id.trim()||depth>32)return false;
      ids.add(b.id);indices.push(i);
      if(b.kind==='if'){
        if(!read(arm(b.id,'then'),depth+1)||!read(arm(b.id,'else'),depth+1))return false;
      }
      if(loop(b)&&!read(arm(b.id,'body'),depth+1))return false;
      ends[i]=cursor;
    }
    return true;
  }
  if(!read('',0)||cursor!==blocks.length)return null;
  return {children,ends};
}

export function relocate(blocks:Block[],from:number,gap:number,scope:string){
  const end=outline(blocks)!.ends[from];
  if(gap>from&&gap<end)return null;
  const next=blocks.slice(),part=next.splice(from,end-from);
  const index=gap>=end?gap-part.length:gap;
  part[0]={...part[0],scope:scope||undefined};
  next.splice(index,0,...part);
  return outline(next)?{blocks:next,index}:null;
}

export function duplicate(blocks:Block[],from:number){
  const end=outline(blocks)!.ends[from];
  const ids=new Set(blocks.map(b=>b.id)),mapping=new Map<string,string>();
  let n=1;
  const copy=blocks.slice(from,end).map(b=>{
    while(ids.has(`b${n}`))n++;
    const id=`b${n++}`;mapping.set(b.id,id);
    const scope=b.scope?.replace(/^[^:]+/,owner=>mapping.get(owner)??owner);
    return {...b,id,scope};
  });
  return [...blocks.slice(0,end),...copy,...blocks.slice(end)];
}
