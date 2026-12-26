import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile,decode,encode,rename,type Project} from '../src/editors/workspace.ts';
import {run} from '../src/core/run.ts';
import {parseTypedExpression} from '../src/language/parse-expression.ts';
import {expressionText,print} from '../src/language/print.ts';
import {evaluate} from '../src/core/values.ts';
import {resolveFlow} from '../src/editors/inference.ts';

test('automatic names survive storage and incompatible references block execution',()=>{
  const p:Project={name:'Check',names:['X'],declarations:[{type:'INTEGER',auto:true}],blocks:[
    {id:'b1',kind:'read',target:'X',expression:''},
    {id:'b2',kind:'write',target:'',expression:'NOT X'},
  ]};
  const resolved=resolveFlow(p);
  assert.deepEqual(decode(encode(resolved)),resolved);
  assert.equal(compile(resolved).ok,true);
  for(const expression of ['X MOD 2','XX']){
    const bad=resolveFlow({...p,blocks:[...p.blocks,{id:'b3',kind:'write',target:'',expression}]});
    assert.equal(compile(bad).ok,false);
  }
});

test('entered text, printed notation and execution agree on grouping and types',()=>{
  for(const [text,expected] of [
    ['2 ^ 3 ^ 2',512],['(2 ^ 3) ^ 2',64],['-2 ^ 2',-4],['(-2) ^ 2',4],
    ['2 ^ -2',0.25],['(7 DIV 2) + 7 MOD 2',4],['7 / 2',3.5],
    ['not false and 3 >= 2',true],['FALSE AND (1 / 0 > 2)',false],
    ['TRUE OR FALSE AND FALSE',true],['"A" + " ب"','A ب'],['"مرحبا" <> ""',true],
    ["'ب' = 'ب'",true],['(2 = 2) = TRUE',true],['"a+b" + "!"','a+b!'],
  ] as const){
    const parsed=parseTypedExpression(text,[]);
    assert(parsed.ok,text);
    const printed=expressionText(parsed.expression);
    const roundTrip=parseTypedExpression(printed,[]);
    assert(roundTrip.ok,printed);
    for(const expr of [parsed.expression,roundTrip.expression]){
      assert.equal(evaluate(expr,new Map(),()=>null),expected,text);
    }
  }
  for(const invalid of ['"unclosed',"'ab'","''",'1 < 2 < 3','(FALSE','1.2.3','2 ^','1 AND']){
    assert(!parseTypedExpression(invalid,[]).ok,invalid);
  }
});

test('typed project round trip protects constants and literal text on rename',()=>{
  const p:Project={name:'Circle',names:['PI','R','Area'],declarations:[
    {type:'REAL',literal:'3.14'},{type:'REAL'},{type:'REAL'},
  ],blocks:[
    {id:'b1',kind:'read',target:'R',expression:''},
    {id:'b2',kind:'assign',target:'Area',expression:'PI * R ^ 2'},
    {id:'b3',kind:'write',target:'',expression:'"R"'},
    {id:'b4',kind:'write',target:'',expression:'Area'},
  ]};
  assert.deepEqual(decode(encode(p)),p);
  const next=rename(p,'R','Radius')!;
  assert.equal(next.blocks[1].expression,'PI * Radius ^ 2');
  assert.equal(next.blocks[2].expression,'"R"');
  const result=compile(next);
  assert(result.ok);
  const source=print(result.program);
  assert.match(source.text,/CONST\s+PI = 3\.14;/);
  const range=source.ranges.get('b2')!;
  assert.equal(source.text.slice(range.start,range.end),'Area ← PI * Radius ^ 2;');
  assert.deepEqual(run(result.program,[2]).steps.map(s=>s.output),[null,null,'R',12.56]);
  const invalid={...p,blocks:[{...p.blocks[0],target:'PI'}]};
  assert.equal(compile(invalid).ok,false);
  assert.equal(decode(encode(invalid)),null);
  assert.equal(compile({...p,blocks:[{...p.blocks[1],expression:'TRUE'}]}).ok,false);
  assert.equal(decode(encode({...p,declarations:[]})),null);
});
