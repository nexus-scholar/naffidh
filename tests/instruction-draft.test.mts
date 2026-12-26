import {test} from 'node:test';
import assert from 'node:assert/strict';
import {instructionDraft} from '../src/editors/instruction-draft.ts';
import {compile,decode,encode,type Project} from '../src/editors/workspace.ts';
import {ui} from '../src/i18n/locale.ts';

const project:Project={
  name:'Cost',names:['Fee','Price'],declarations:[{type:'INTEGER',literal:'5'},{type:'INTEGER'}],
  blocks:[{id:'b2',kind:'read',target:'Price',expression:''}],
};
const empty={target:'',fresh:'',expression:'',upper:''};

test('READ accepts a name, reuses its spelling and excludes constants',()=>{
  const draft=instructionDraft(project,'read',1,undefined,'');
  assert.deepEqual(draft.writable,['Price']);
  assert.equal(draft.initialTarget,'Price');
  for(const [fresh,error] of [['READ(X)',ui.readName],['fee',ui.constantDestination],['2var',ui.invalidName]]){
    const result=draft.evaluate({...empty,fresh});
    assert.equal(result.next,null);
    assert.equal(result.error,error);
    assert.equal(result.focus,'fresh');
  }
  const next=draft.evaluate({...empty,fresh:'price'}).next!;
  assert.equal(next.blocks[1].target,'Price');
  assert.deepEqual(next.names,project.names);
});

test('an incomplete expression stays editable and leaves the original project untouched',()=>{
  const before=encode(project);
  const draft=instructionDraft(project,'assign',1,undefined,'');
  const invalid=draft.evaluate({...empty,fresh:'Total',expression:'Prcie * 2'});
  assert(invalid.next&&invalid.keepDraft&&invalid.warning);
  assert.equal(invalid.error,'');
  assert.deepEqual(decode(encode(invalid.next)),invalid.next);
  assert.equal(compile(invalid.next).ok,false);
  const valid=draft.evaluate({...empty,fresh:'Total',expression:'Price × ٢'});
  assert(valid.next&&!valid.keepDraft&&!valid.warning);
  assert.equal(valid.preview,'Total ← Price * 2');
  assert.deepEqual(valid.next.declarations?.at(-1),{type:'INTEGER',auto:true});
  assert.equal(valid.next.blocks[1].id,'b1');
  assert.equal(encode(project),before);
});

test('FOR rejects control characters in either bound and preserves nested block identity on repair',()=>{
  const draft=instructionDraft(project,'for',1,undefined,'');
  const range={...empty,fresh:'I',expression:'1',upper:'Price'};
  for(const field of ['expression','upper']){
    const result=draft.evaluate({...range,[field]:'1\u202e'});
    assert.equal(result.focus,field);
    assert.equal(result.next,null);
    assert.equal(result.error,ui.expressionSymbols);
  }
  const loop=draft.evaluate(range).next!;
  const scope=loop.blocks[1].id+':body';
  const write={...empty,expression:'I'};
  assert.equal(instructionDraft(loop,'write',2,undefined,'missing:body').evaluate(write).error,ui.nesting);
  const nested=instructionDraft(loop,'write',2,undefined,scope).evaluate(write).next!;
  const revised=instructionDraft(nested,'write',2,nested.blocks[2],scope).evaluate({...write,expression:'I + 1'}).next!;
  assert.equal(revised.blocks[2].scope,scope);
  assert.equal(revised.blocks[2].id,nested.blocks[2].id);
  assert.equal(compile(revised).ok,true);
});
