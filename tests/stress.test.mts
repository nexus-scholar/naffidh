import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Expression,Program} from '../src/core/model.ts';
import {createMachine} from '../src/core/machine.ts';
import {run} from '../src/core/run.ts';
import {evaluate,infer} from '../src/core/values.ts';
import {frame} from '../src/playback/frame.ts';
import {parseTypedExpression} from '../src/language/parse-expression.ts';
import {expressionText,print} from '../src/language/print.ts';
import {compile,decode,encode,history,type Project} from '../src/editors/workspace.ts';
import {resolveFlow} from '../src/editors/inference.ts';
import {arm,duplicate,outline,relocate,type Block} from '../src/editors/structure.ts';
import {statements} from '../src/core/identity.ts';

// Fixed seeds make a failure reproducible; no clock, network or external fixtures.
function random(seed:number){
  return (limit:number)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed/4294967296*limit);
  };
}
test('2,000 arithmetic trees agree with an independent integer calculation and reparse',()=>{
  const pick=random(174);
  function build(depth:number):[string,number]{
    if(!depth||!pick(5)){const n=pick(17)-8;return [String(n),n];}
    const [x,a]=build(depth-1),[y,b]=build(depth-1);
    const choices:[string,number][]=[['+',a+b],['-',a-b],['*',a*b]];
    if(b!==0)choices.push(['DIV',Math.trunc(a/b)],['MOD',a-Math.trunc(a/b)*b]);
    const [op,value]=choices[pick(choices.length)];
    return [`(${x} ${op} ${y})`,value||0];
  }
  for(let i=0;i<2000;i++){
    const [text,value]=build(4);
    const parsed=parseTypedExpression(text,[]);assert(parsed.ok,text);
    const normalized=expressionText(parsed.expression);
    const again=parseTypedExpression(normalized,[]);assert(again.ok,normalized);
    for(const expr of [parsed.expression,again.expression]){
      assert.equal(infer(expr,new Map()),'INTEGER');
      assert.equal(evaluate(expr,new Map(),()=>null),value,text);
    }
  }
});

test('500 mixed classroom programs: inference, storage, stepping, repeated READ and replay',()=>{
  const pick=random(781);
  for(let i=0;i<500;i++){
    const count=pick(7),threshold=pick(5)-2,increment=1+pick(3);
    const inputs=Array.from({length:count},()=>pick(13)-5);
    const expected:number[]=[];
    let total=0;
    for(const input of inputs){
      for(let x=input;x>threshold;x-=increment)total+=x%2===0?x:-x;
      expected.push(total);
    }
    const names=['I','X','Total'];
    const draft:Project={name:'Practice',names,declarations:names.map(()=>({type:'INTEGER',auto:true})),blocks:[
      {id:'b1',kind:'assign',target:'Total',expression:'0'},
      {id:'b2',kind:'for',target:'I',expression:'1',upper:String(count)},
      {id:'b3',scope:'b2:body',kind:'read',target:'X',expression:''},
      {id:'b4',scope:'b2:body',kind:'while',target:'',expression:`X > ${threshold}`},
      {id:'b5',scope:'b4:body',kind:'if',target:'',expression:'X MOD 2 = 0'},
      {id:'b6',scope:'b5:then',kind:'assign',target:'Total',expression:'Total + X'},
      {id:'b7',scope:'b5:else',kind:'assign',target:'Total',expression:'Total - X'},
      {id:'b8',scope:'b4:body',kind:'assign',target:'X',expression:`X - ${increment}`},
      {id:'b9',scope:'b2:body',kind:'write',target:'',expression:'Total'},
    ]};
    const loaded=decode(encode(draft));assert(loaded);
    const result=compile(resolveFlow(loaded));assert(result.ok);
    const p=result.program,m=createMachine(p);
    let state=m.getState(),index=0;
    while(state.status==='waiting'||state.status==='ready'){
      const prev=state;
      state=state.status==='waiting'?m.provideInput(inputs[index++]):m.step();
      assert.equal(state.steps.length,prev.steps.length+1);
      assert.equal(state.steps.at(-1)?.before,prev.memory);
    }
    assert.equal(state.status,'done');assert.equal(index,count);
    assert.equal(state.memory.TOTAL,total);assert.equal(state.memory.I,count+1);
    assert.deepEqual(state.steps,run(p,inputs).steps);
    const cut=pick(state.steps.length+1);
    const k=state.steps.slice(0,cut).filter(s=>s.kind==='write').length;
    assert.deepEqual(frame(p,state,cut).output,expected.slice(0,k));
    assert.deepEqual(frame(p,state,state.steps.length).output,expected);
  }
});

test('10,000 noisy expressions and 1,000 truncated drafts never crash or silently finish',()=>{
  const pick=random(714),chars=[...'XYZ+-/*^,(). <=>123٠٩"\'🧪ر_~'];
  const sample=encode({name:'Sample',names:['X'],blocks:[{kind:'read',id:'b1',target:'X',expression:''}]});
  for(let i=0;i<10000;i++){
    const text=Array.from({length:pick(270)},()=>chars[pick(chars.length)]).join('');
    const result=parseTypedExpression(text,['X']);
    if(!result.ok)assert(result.start>=0&&result.start<=result.end&&result.end<=text.length);
    if(i<1000)assert.equal(decode(sample.slice(0,pick(sample.length))),null);
  }
});

test('maximum draft size, depth and 100 undo/redo snapshots',()=>{
  const names=Array.from({length:64},(_,i)=>`V${i}`);
  const draft:Project={name:'Large',names,blocks:Array.from({length:256},(_,i)=>({
    id:`b${i}`,target:'',kind:i<32?'if':'write',expression:i<32?'TRUE':`"${'ب'.repeat(254)}"`,
    ...(i?{scope:`b${Math.min(i,32)-1}:then`}:{}),
  }))};
  const loaded=decode(encode(draft));assert(loaded);
  const result=compile(loaded);assert(result.ok);
  assert.equal(print(result.program).ranges.size,256);
  const trace=run(result.program,[]);
  assert.equal(trace.status,'done');assert.equal(trace.steps.length,256);
  assert.equal(frame(result.program,trace,256).output.length,224);
  const h=history(draft);
  for(let i=1;i<=150;i++)h.commit({...draft,name:`P${i}`});
  while(h.canUndo)h.undo();
  assert.equal(h.current.name,'P50');
  while(h.canRedo)h.redo();
  assert.equal(h.current.name,'P150');
});

test('suspended machine retains its own program when a caller edits the original',()=>{
  const expr:Expression={kind:'integer',value:2};
  const p:Program={name:'Demo',variables:[{name:'X',type:'INTEGER'}],body:[
    {kind:'read',id:'r',target:'X'},{kind:'write',id:'w',expression:expr},
  ]};
  const m=createMachine(p);
  expr.value=99;
  assert.equal(m.runUntilPause([1]).steps[1].output,2);
  assert.equal(run(p,[1]).steps[1].output,99);
});

test('multiple short-circuited names identify the actual missing input',()=>{
  const expr=parseTypedExpression('(FALSE AND A) OR B',['A','B']);assert(expr.ok);
  const state=createMachine({name:'Missing',variables:[{name:'A',type:'BOOLEAN'},{name:'B',type:'BOOLEAN'}],
    body:[{kind:'write',id:'w',expression:expr.expression}]}).step();
  assert(state.status==='error');assert.equal(state.code,'UNINITIALIZED');
  assert.equal('variable' in state?state.variable:undefined,'B');
});

test('paper notation preserves quoted values, names, positions and arithmetic',()=>{
  for(const [source,value] of [['−٣ × ٢ + ٨ ÷ ٤',-4],['١٫٥ + 2,5',4],['"٣×٥,٠"','٣×٥,٠'],["'÷'",'÷']] as const){
    const parsed=parseTypedExpression(source,[]);assert(parsed.ok);
    assert.equal(evaluate(parsed.expression,new Map(),()=>null),value);
  }
  assert(!parseTypedExpression('X٢',['X2']).ok);
  const issue=parseTypedExpression('٢ × Typo',[]);
  assert(!issue.ok);assert.equal(issue.start,4);
});

test('1,000 deterministic edits preserve branch ownership, unique IDs and saved order',()=>{
  const pick=random(1999);
  let blocks:Block[]=[];
  for(let pass=0;pass<1000;pass++){
    const layout=outline(blocks);assert(layout);
    const scopes=[...layout.children.keys()];
    const scope=scopes[pick(scopes.length)],siblings=layout.children.get(scope)!;
    const owner=blocks.findIndex(b=>arm(b.id,'then')===scope||arm(b.id,'else')===scope||arm(b.id,'body')===scope);
    const end=siblings.length?layout.ends[siblings[siblings.length-1]]:scope.endsWith(':else')?layout.ends[owner]:owner+1;
    const at=siblings[pick(siblings.length+1)]??end;
    const from=pick(blocks.length);
    const operation=blocks.length>75?0:pick(6);
    if(blocks.length&&operation===0)blocks.splice(from,layout.ends[from]-from);
    else if(blocks.length&&operation===1)blocks=duplicate(blocks,from);
    else if(blocks.length&&operation===2)blocks=relocate(blocks,from,at,scope)?.blocks??blocks;
    else{
      const kind=(['if','while','write'] as const)[pick(3)];
      const next=blocks.slice();
      next.splice(at,0,{kind,id:`b${10000+pass}`,target:'',expression:kind==='write'?`${pass}`:'FALSE',...(scope?{scope}:{})});
      if(outline(next))blocks=next;
    }
    const loaded=decode(encode({name:'Edit',names:[],blocks}));assert(loaded,`edit ${pass}`);
    const result=compile(loaded);assert(result.ok);
    assert.deepEqual([...statements(result.program.body)].map(s=>s.id),blocks.map(b=>b.id));
    assert.equal(print(result.program).ranges.size,blocks.length);
    assert.equal(run(result.program,[]).status,'done');
  }
});
