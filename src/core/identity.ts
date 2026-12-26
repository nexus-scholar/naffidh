import type {Statement} from './model.ts';

/** A source node has one ID even when execution visits it repeatedly. */
export function invalidNodeId(nodes: Iterable<{ id: string }>): string | undefined {
  const seen = new Set<string>();
  for (const { id } of nodes) {
    if (!id.trim() || seen.has(id)) return id;
    seen.add(id);
  }
  return undefined;
}

/** Source order, including both arms, independent of runtime decisions. */
export function* statements(body:readonly Statement[]):Generator<Statement>{
  const stack=[body[Symbol.iterator]()];
  while(stack.length){
    const next=stack[stack.length-1].next();
    if(next.done){stack.pop();continue;}
    const s=next.value;
    yield s;
    if(s.kind==='while'||s.kind==='for')stack.push(s.body[Symbol.iterator]());
    if(s.kind==='if'){
      if(s.elseBody)stack.push(s.elseBody[Symbol.iterator]());
      stack.push(s.thenBody[Symbol.iterator]());
    }
  }
}

/** A counter is read-only throughout its body, including unselected branches. */
export function counterViolation(body:readonly Statement[]):string|undefined{
  const active=new Set<string>();
  const pending:(Statement|string)[]=[...body].reverse();
  while(pending.length){
    const s=pending.pop()!;
    if(typeof s==='string'){active.delete(s);continue;}
    const target=s.kind==='for'?s.counter:'target' in s?s.target:null;
    if(target&&active.has(target.toUpperCase()))return s.id;
    if(s.kind==='for'){
      const key=s.counter.toUpperCase();active.add(key);pending.push(key);
    }
    const push=(items:readonly Statement[])=>{
      for(let i=items.length-1;i>=0;i--)pending.push(items[i]);
    };
    if(s.kind==='if'){push(s.elseBody??[]);push(s.thenBody);}
    else if('body' in s)push(s.body);
  }
  return undefined;
}
