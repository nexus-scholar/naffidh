import assert from 'node:assert/strict';
import {test} from 'node:test';
import {run} from '../src/core/run.ts';
import {compile,type Project} from '../src/editors/workspace.ts';
import {diagramModel,diagramPlayback,selectionTools} from '../src/editors/diagram-state.ts';
import {relocate} from '../src/editors/structure.ts';
import {isLit} from '../src/visuals/connectors.ts';

const project:Project={name:'Count',names:['I'],blocks:[
  {id:'b1',kind:'for',target:'I',expression:'1',upper:'2'},
  {id:'b2',kind:'if',target:'',expression:'I = 1',scope:'b1:body'},
  {id:'b3',kind:'write',target:'',expression:'I',scope:'b2:then'},
  {id:'b4',kind:'while',target:'',expression:'FALSE',scope:'b2:else'},
  {id:'b5',kind:'write',target:'',expression:'I',scope:'b1:body'},
  {id:'b6',kind:'write',target:'',expression:'0'},
]};
const model=(p:Project)=>diagramModel(p.blocks,compile(p),1);

test('empty branches and loops retain their own insertion positions in preorder',()=>{
  const m=model(project);
  assert.equal(m.lastGap.get('b2:then'),3);
  for(const scope of ['b4:body','b2:else'])assert.equal(m.lastGap.get(scope),4);
  assert.equal(m.lastGap.get('b1:body'),5);
  assert.equal(m.lastGap.get(''),6);
  for(const skip of [['b3'],['b4'],['b3','b4']]){
    const next=model({...project,blocks:project.blocks.filter(b=>!skip.includes(b.id))});
    assert.equal(next.lastGap.get('b2:then'),skip.includes('b3')?2:3);
    assert.equal(next.lastGap.get('b2:else'),next.indices.get('b5'));
  }
  assert.equal(model({...project,blocks:[]}).lastGap.get(''),0);
});

test('selection follows an entire group across sibling moves and respects the copy limit',()=>{
  const m=model(project),tools=selectionTools(m,'b2')!;
  assert.equal(tools.up,undefined);
  assert.equal(tools.down,5);
  assert.equal(tools.group,true);
  const next=relocate(project.blocks,tools.index,tools.down!,tools.scope)!;
  assert.deepEqual(next.blocks.map(b=>b.id),['b1','b5','b2','b3','b4','b6']);
  const moved=selectionTools(model({...project,blocks:next.blocks}),'b2')!;
  assert.equal(moved.index,2);
  assert.equal(moved.up,1);
  assert.equal(moved.down,undefined);
  assert.equal(selectionTools(m,'absent'),undefined);
  const full=model({...project,blocks:[...project.blocks,...Array.from({length:249},(_,i)=>({...project.blocks[5],id:`b${i+7}`}))]});
  assert.equal(selectionTools(full,'b2')?.canCopy,false);
  assert.equal(selectionTools(full,'b6')?.canCopy,true);
});

test('the diagram keeps an invalid draft visible and identifies its one diagnostic',()=>{
  const blocks=project.blocks.map(b=>b.id==='b2'?{...b,expression:''}:b);
  const m=model({...project,blocks});
  assert.equal(m.labels[1],'?');
  assert.equal(m.labels[0],'FOR I ← 1 TO 2 DO');
  assert(selectionTools(m,'b2')?.error);
  assert.equal(selectionTools(m,'b1')?.error,undefined);
});

test('the actual runner prefix determines the lit branch, repeat, increment and exit on arbitrary seeks',()=>{
  const result=compile(project);
  assert(result.ok);
  const {steps}=run(result.program,[]);
  const routes=diagramPlayback(project.blocks);
  const at=(n:number)=>routes(steps.slice(0,n));
  const first=at(3);
  assert.equal(first.get('b2'),'then');
  assert.equal(at(4),first);
  const increment=at(6);
  assert.equal(increment.get('b1'),'increment');
  assert(isLit({id:'b1',route:'repeat'},increment));
  assert.equal(at(7).has('b2'),false);
  const second=at(9);
  assert.equal(second.get('b2'),'else');
  assert(isLit({id:'b4',route:'exit'},second));
  assert(!isLit({id:'b4',route:'repeat'},second));
  assert(isLit({id:'b1',route:'exit'},at(steps.length)));
  assert.deepEqual(at(3),first);
  assert.equal(at(0).size,0);
  assert.deepEqual(at(9),second);
});
