import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMachine, type MachineState} from '../src/core/machine.ts';
import {checked, evaluate, infer, parseInput, Problem} from '../src/core/values.ts';
import type {BinaryOperator, Expression, Fault, Primitive, Program, Value} from '../src/core/model.ts';

const integer = (value:number):Expression => ({kind:'integer',value});
const real = (value:number):Expression => ({kind:'real',value});
const boolean = (value:boolean):Expression => ({kind:'boolean',value});
const string = (value:string):Expression => ({kind:'string',value});
const name = (value:string):Expression => ({kind:'name',name:value});
const bin = (op:BinaryOperator,left:Expression,right:Expression):Expression =>
  ({kind:'binary',op,left,right});
const un = (op:'+'|'-'|'NOT',operand:Expression):Expression =>
  ({kind:'unary',op,operand});
const signed = (value:number):Expression =>
  value<0?un('-',integer(-value)):integer(value);

const types = (decls:Record<string,Primitive>)=>new Map(
  Object.entries(decls).map(([key,type])=>[key.toUpperCase(),type] as const));
const lookup = (values:Record<string,Value|null>)=>(key:string)=>values[key.toUpperCase()]??null;
const empty = new Map<string,Primitive>();

function program(
  variables:Program['variables'],
  body:Program['body'],
  constants?:Program['constants'],
):Program {
  return {name:'Typed',variables,body,...(constants?{constants}:{})};
}

function fault(run:()=>unknown,code:Fault){
  assert.throws(run,(error:unknown)=>error instanceof Problem&&error.code===code);
}

function expectWaiting(state:MachineState,target:string,type:Primitive){
  assert.equal(state.status,'waiting');
  if(state.status!=='waiting')throw new Error('Expected waiting');
  assert.equal(state.target,target);
  assert.equal(state.type,type);
  assert.equal(state.code,'INPUT_REQUIRED');
}

function expectError(state:MachineState,code:Fault,nodeId:string|null){
  assert.equal(state.status,'error');
  if(state.status!=='error')throw new Error('Expected error');
  assert.equal(state.code,code);
  assert.equal(state.nodeId,nodeId);
}

test('CHAR accepts one Unicode scalar; STRING accepts empty and up to 256 scalars',()=>{
  for(const value of ['A','é','ع','😀'])assert.equal(checked('CHAR',value),value);
  for(const value of ['','AB','e\u0301','😀😀','\ud800','a\nb','\u202e']){
    fault(()=>checked('CHAR',value),'INVALID_TEXT');
  }
  for(const value of [0,true,null,{},[]] as unknown[]){
    fault(()=>checked('CHAR',value as Value),'TYPE_MISMATCH');
  }
  assert.equal(checked('STRING',''),'');
  assert.equal(checked('STRING','😀'.repeat(256)),'😀'.repeat(256));
  for(const value of ['a'.repeat(257),'a\ud800b','a\tb','a\u2066b']){
    fault(()=>checked('STRING',value),'INVALID_TEXT');
  }
  fault(()=>checked('BOOLEAN','TRUE'),'TYPE_MISMATCH');
  fault(()=>checked('INTEGER','1'),'TYPE_MISMATCH');
  fault(()=>checked('REAL','1.5'),'TYPE_MISMATCH');
});

test('REAL rejects nonfinite values and parseInput rejects invalid REAL text',()=>{
  for(const value of [Infinity,-Infinity,NaN])fault(()=>checked('REAL',value),'INVALID_REAL');
  assert.equal(checked('REAL',2),2);
  assert(Object.is(checked('REAL',-0),0));
  assert.equal(checked('INTEGER',Number.MAX_SAFE_INTEGER),Number.MAX_SAFE_INTEGER);
  for(const value of [1.5,Number.MAX_SAFE_INTEGER+1]){
    fault(()=>checked('INTEGER',value),'INVALID_INTEGER');
  }
  fault(()=>evaluate(real(Infinity),empty,()=>null),'INVALID_REAL');
  fault(()=>evaluate(real(NaN),empty,()=>null),'INVALID_REAL');
  fault(()=>evaluate(bin('/',real(1e200),real(1e-200)),empty,()=>null),'INVALID_REAL');
  assert.equal(parseInput('REAL',' 1.5 '),1.5);
  assert.equal(parseInput('REAL','-0.5'),-0.5);
  assert.equal(parseInput('REAL','١٫٥'),1.5);
  assert.equal(parseInput('REAL','٢,٥'),2.5);
  for(const raw of ['','  ','abc','NaN','Infinity','1.2.3','1e3','.5','5.','9'.repeat(400)]){
    assert.equal(parseInput('REAL',raw),null);
  }
});

test('progressive typed READ exposes pending type and commits empty string and false',()=>{
  const m=createMachine(program([
    {name:'X',type:'INTEGER'},
    {name:'R',type:'REAL'},
    {name:'B',type:'BOOLEAN'},
    {name:'C',type:'CHAR'},
    {name:'S',type:'STRING'},
  ],[
    {id:'r1',kind:'read',target:'X'},
    {id:'r2',kind:'read',target:'R'},
    {id:'r3',kind:'read',target:'B'},
    {id:'r4',kind:'read',target:'C'},
    {id:'r5',kind:'read',target:'S'},
  ]));
  const first=m.getState();
  expectWaiting(first,'X','INTEGER');
  assert.deepEqual(first.memory,{X:null,R:null,B:null,C:null,S:null});
  assert.equal(first.steps.length,0);

  const afterInteger=m.provideInput(4);
  expectWaiting(afterInteger,'R','REAL');
  assert.equal(afterInteger.steps.length,1);
  assert.equal(afterInteger.memory.X,4);
  assert.equal(afterInteger.memory.R,null);
  assert.equal(afterInteger.steps[0].kind,'read');
  assert.equal(afterInteger.steps[0].value,4);
  assert.equal(afterInteger.steps[0].output,null);

  expectWaiting(m.provideInput(2),'B','BOOLEAN');
  const afterBoolean=m.provideInput(false);
  expectWaiting(afterBoolean,'C','CHAR');
  assert.strictEqual(afterBoolean.memory.B,false);
  assert.notEqual(afterBoolean.memory.B,null);
  const afterChar=m.provideInput('😀');
  expectWaiting(afterChar,'S','STRING');
  assert.equal(afterChar.memory.C,'😀');

  const done=m.provideInput('');
  assert.equal(done.status,'done');
  assert.strictEqual(done.memory.S,'');
  assert.notEqual(done.memory.S,null);
  assert.deepEqual(done.steps.map(step=>step.value),[4,2,false,'😀','']);
  assert.deepEqual(done.steps.map(step=>step.output),[null,null,null,null,null]);
  assert.equal(done.steps.length,5);
});

test('invalid typed inputs fault without committing a step or changing memory',()=>{
  const cases:[Primitive,Value,Fault][]=[
    ['INTEGER',1.5,'INVALID_INTEGER'],
    ['REAL',NaN,'INVALID_REAL'],
    ['REAL',Infinity,'INVALID_REAL'],
    ['BOOLEAN','TRUE','TYPE_MISMATCH'],
    ['CHAR','AB','INVALID_TEXT'],
    ['STRING','a\nb','INVALID_TEXT'],
  ];
  for(const [type,input,code] of cases){
    const m=createMachine(program([{name:'V',type}],[{id:'r',kind:'read',target:'V'}]));
    expectWaiting(m.getState(),'V',type);
    const failed=m.provideInput(input);
    expectError(failed,code,'r');
    assert.equal(failed.steps.length,0);
    assert.equal(failed.memory.V,null);
    assert.deepEqual(m.getState(),failed);
  }
});

test('constants infer types from literals and reject READ and assignment',()=>{
  const constants:NonNullable<Program['constants']>=[
    {name:'MAX',literal:{kind:'integer',value:10}},
    {name:'PI',literal:{kind:'real',value:3.5}},
    {name:'ON',literal:{kind:'boolean',value:true}},
    {name:'SEP',literal:{kind:'char',value:'-'}},
    {name:'TAG',literal:{kind:'string',value:'v1'}},
  ];
  const readOnly=createMachine(program([{name:'X',type:'INTEGER'}],[
    {id:'c1',kind:'write',expression:name('MAX')},
    {id:'c2',kind:'write',expression:bin('+',name('MAX'),integer(1))},
    {id:'c3',kind:'write',expression:name('PI')},
    {id:'c4',kind:'write',expression:name('ON')},
    {id:'c5',kind:'write',expression:name('SEP')},
    {id:'c6',kind:'write',expression:name('TAG')},
  ],constants)).runUntilPause();
  assert.equal(readOnly.status,'done');
  assert.deepEqual(readOnly.steps.map(step=>step.output),[10,11,3.5,true,'-','v1']);
  assert.equal(readOnly.memory.MAX,10);
  assert.equal(readOnly.memory.X,null);

  const assign=createMachine(program([{name:'X',type:'INTEGER'}],[
    {id:'set',kind:'assign',target:'X',expression:integer(1)},
    {id:'bad',kind:'assign',target:'max',expression:integer(9)},
  ],constants));
  const prior=assign.step();
  assert.equal(prior.status,'ready');
  const failed=assign.step();
  expectError(failed,'CONSTANT_TARGET','bad');
  assert.deepEqual(failed.memory,prior.memory);
  assert.deepEqual(failed.steps,prior.steps);
  assert.equal(failed.memory.MAX,10);
  assert.equal(failed.memory.X,1);
  assert.deepEqual(assign.step(),failed);

  const read=createMachine(program([{name:'X',type:'INTEGER'}],[
    {id:'badread',kind:'read',target:'MAX'},
  ],constants));
  const blocked=read.getState();
  expectError(blocked,'CONSTANT_TARGET','badread');
  assert.equal(blocked.steps.length,0);
  assert.equal(blocked.memory.MAX,10);
  assert.equal(blocked.memory.X,null);
  assert.deepEqual(read.step(),blocked);
  assert.deepEqual(read.runUntilPause([4]),blocked);
});

test('REAL promotion widens INTEGER expressions and rejects narrowing',()=>{
  const env=types({I:'INTEGER',R:'REAL'});
  assert.equal(infer(bin('+',integer(1),real(2)),env),'REAL');
  assert.equal(infer(bin('-',integer(5),real(1)),env),'REAL');
  assert.equal(infer(bin('*',integer(2),real(3)),env),'REAL');
  assert.equal(infer(bin('=',integer(2),real(2)),env),'BOOLEAN');
  assert.equal(evaluate(integer(2),env,()=>null,'REAL'),2);
  assert.equal(evaluate(bin('+',integer(1),real(2.5)),env,()=>null,'REAL'),3.5);
  assert.equal(evaluate(bin('-',real(5),integer(2)),env,()=>null),3);
  fault(()=>evaluate(bin('+',integer(1),real(2.5)),env,()=>null,'INTEGER'),'TYPE_MISMATCH');
  fault(()=>evaluate(real(2),env,()=>null,'INTEGER'),'TYPE_MISMATCH');
  fault(()=>evaluate(bin('/',integer(6),integer(2)),env,()=>null,'INTEGER'),'TYPE_MISMATCH');

  const widened=createMachine(program([
    {name:'I',type:'INTEGER'},{name:'R',type:'REAL'},
  ],[
    {id:'widen',kind:'assign',target:'R',expression:bin('+',integer(1),integer(2))},
    {id:'fraction',kind:'assign',target:'R',expression:bin('/',integer(7),integer(2))},
    {id:'use',kind:'write',expression:bin('+',name('R'),integer(1))},
  ])).runUntilPause();
  assert.equal(widened.status,'done');
  assert.equal(widened.memory.R,3.5);
  assert.deepEqual(widened.steps.map(step=>step.value),[3,3.5,4.5]);
  assert.deepEqual(widened.steps.map(step=>step.output),[null,null,4.5]);

  for(const expression of [real(2),bin('/',integer(7),integer(2)),bin('+',integer(1),real(2.5))]){
    const m=createMachine(program([{name:'I',type:'INTEGER'}],[
      {id:'bad',kind:'assign',target:'I',expression},
    ]));
    const failed=m.step();
    expectError(failed,'TYPE_MISMATCH','bad');
    assert.equal(failed.memory.I,null);
    assert.equal(failed.steps.length,0);
  }
});

test('DIV truncates toward zero and MOD follows the dividend for negative operands',()=>{
  for(const [a,b,quotient,remainder] of [
    [-7,3,-2,-1],
    [7,-3,-2,1],
    [-7,-3,2,-1],
    [7,3,2,1],
  ]){
    assert.equal(infer(bin('DIV',signed(a),signed(b)),empty),'INTEGER');
    assert.equal(infer(bin('MOD',signed(a),signed(b)),empty),'INTEGER');
    assert.equal(evaluate(bin('DIV',signed(a),signed(b)),empty,()=>null),quotient);
    assert.equal(evaluate(bin('MOD',signed(a),signed(b)),empty,()=>null),remainder);
  }
  fault(()=>evaluate(bin('DIV',real(7),integer(2)),empty,()=>null),'TYPE_MISMATCH');
  fault(()=>evaluate(bin('MOD',integer(7),real(2)),empty,()=>null),'TYPE_MISMATCH');
  fault(()=>evaluate(bin('DIV',integer(7),boolean(true)),empty,()=>null),'TYPE_MISMATCH');
});

test('/ yields REAL and power yields INTEGER only for a nonnegative integer literal exponent',()=>{
  const env=types({I:'INTEGER',R:'REAL'});
  assert.equal(infer(bin('/',integer(7),integer(2)),env),'REAL');
  assert.equal(infer(bin('/',real(7),integer(2)),env),'REAL');
  assert.equal(evaluate(bin('/',integer(7),integer(2)),env,()=>null),3.5);
  assert.equal(evaluate(bin('/',integer(6),integer(2)),env,()=>null,'REAL'),3);
  assert.equal(evaluate(bin('/',integer(7),real(2)),env,()=>null),3.5);
  fault(()=>evaluate(bin('/',boolean(true),integer(2)),env,()=>null),'TYPE_MISMATCH');

  assert.equal(infer(bin('^',integer(2),integer(3)),env),'INTEGER');
  assert.equal(infer(bin('^',un('-',integer(2)),integer(3)),env),'INTEGER');
  assert.equal(infer(bin('^',integer(2),integer(0)),env),'INTEGER');
  assert.equal(infer(bin('^',integer(2),un('-',integer(1))),env),'REAL');
  assert.equal(infer(bin('^',real(2),integer(3)),env),'REAL');
  assert.equal(infer(bin('^',integer(2),real(3)),env),'REAL');
  assert.equal(evaluate(bin('^',integer(2),integer(3)),env,()=>null),8);
  assert.equal(evaluate(bin('^',un('-',integer(2)),integer(3)),env,()=>null),-8);
  assert.equal(evaluate(bin('^',integer(2),integer(0)),env,()=>null),1);
  assert.equal(evaluate(bin('^',integer(2),un('-',integer(1))),env,()=>null),0.5);
  assert.equal(evaluate(bin('^',integer(2),real(0.5)),env,()=>null),Math.sqrt(2));
  assert.equal(evaluate(bin('^',real(2),integer(3)),env,()=>null),8);
  fault(()=>evaluate(bin('^',boolean(true),integer(2)),env,()=>null),'TYPE_MISMATCH');
  fault(()=>evaluate(bin('^',integer(2),boolean(true)),env,()=>null),'TYPE_MISMATCH');
});

test('Boolean AND/OR short-circuit but still type-check both operands',()=>{
  const env=types({B:'BOOLEAN',U:'BOOLEAN',X:'INTEGER'});
  const values=lookup({B:false});
  assert.equal(evaluate(bin('AND',boolean(false),name('U')),env,values),false);
  assert.equal(evaluate(bin('OR',boolean(true),name('U')),env,values),true);
  assert.equal(evaluate(bin('AND',boolean(false),bin('=',bin('/',integer(1),integer(0)),integer(0))),env,values),false);
  assert.equal(evaluate(bin('AND',boolean(true),name('B')),env,values),false);
  assert.equal(evaluate(bin('OR',boolean(false),name('B')),env,values),false);
  fault(()=>evaluate(bin('AND',boolean(true),name('U')),env,values),'UNINITIALIZED');
  fault(()=>evaluate(bin('OR',boolean(false),name('U')),env,values),'UNINITIALIZED');

  for(const op of ['AND','OR'] as const){
    fault(()=>evaluate(bin(op,boolean(op==='OR'),integer(1)),env,values),'TYPE_MISMATCH');
    fault(()=>evaluate(bin(op,boolean(op==='OR'),name('MISSING')),env,values),'UNDECLARED');
    fault(()=>infer(bin(op,integer(1),integer(2)),env),'TYPE_MISMATCH');
  }
  fault(()=>evaluate(un('NOT',integer(1)),env,values),'TYPE_MISMATCH');
  assert.equal(evaluate(un('NOT',boolean(true)),env,values),false);
  assert.equal(evaluate(un('NOT',boolean(false)),env,values),true);

  const m=createMachine(program([
    {name:'U',type:'BOOLEAN'},
  ],[
    {id:'and',kind:'write',expression:bin('AND',boolean(false),name('U'))},
    {id:'or',kind:'write',expression:bin('OR',boolean(true),name('U'))},
  ])).runUntilPause();
  assert.equal(m.status,'done');
  assert.deepEqual(m.steps.map(step=>step.output),[false,true]);
  assert.equal(m.memory.U,null);
});

test('false and empty string are initialized values distinct from null',()=>{
  const env=types({B:'BOOLEAN',S:'STRING'});
  assert.strictEqual(evaluate(name('B'),env,lookup({B:false})),false);
  assert.strictEqual(evaluate(name('S'),env,lookup({S:''})),'');
  assert.equal(evaluate(bin('=',name('B'),boolean(false)),env,lookup({B:false})),true);
  assert.equal(evaluate(bin('=',name('S'),string('')),env,lookup({S:''})),true);
  for(const [variable,values] of [
    ['B',{}],
    ['B',{B:null}],
    ['S',{}],
    ['S',{S:null}],
  ] as const){
    fault(()=>evaluate(name(variable),env,lookup(values)),'UNINITIALIZED');
  }

  const m=createMachine(program([
    {name:'B',type:'BOOLEAN'},{name:'S',type:'STRING'},
  ],[
    {id:'rb',kind:'read',target:'B'},
    {id:'rs',kind:'read',target:'S'},
    {id:'wb',kind:'write',expression:name('B')},
    {id:'ws',kind:'write',expression:name('S')},
  ]));
  assert.equal(m.getState().memory.B,null);
  assert.equal(m.getState().memory.S,null);
  const afterFalse=m.provideInput(false);
  assert.strictEqual(afterFalse.memory.B,false);
  assert.notEqual(afterFalse.memory.B,null);
  expectWaiting(afterFalse,'S','STRING');
  const afterEmpty=m.provideInput('');
  assert.strictEqual(afterEmpty.memory.S,'');
  assert.notEqual(afterEmpty.memory.S,null);
  const done=m.runUntilPause();
  assert.equal(done.status,'done');
  assert.strictEqual(done.memory.B,false);
  assert.strictEqual(done.memory.S,'');
  assert.deepEqual(done.steps.map(step=>step.output),[null,null,false,'']);

  const unset=createMachine(program([{name:'X',type:'INTEGER'}],[
    {id:'w',kind:'write',expression:name('X')},
  ]));
  const failed=unset.step();
  expectError(failed,'UNINITIALIZED','w');
  assert.equal(failed.memory.X,null);
  assert.equal(failed.steps.length,0);
});

test('division by zero and arithmetic faults preserve committed memory and steps',()=>{
  for(const op of ['/','DIV','MOD'] as const){
    fault(()=>evaluate(bin(op,integer(7),integer(0)),empty,()=>null),'DIVISION_BY_ZERO');
  }
  fault(()=>evaluate(bin('/',real(1),real(0)),empty,()=>null),'DIVISION_BY_ZERO');
  fault(()=>evaluate(bin('/',integer(1),real(0)),empty,()=>null),'DIVISION_BY_ZERO');

  const m=createMachine(program([
    {name:'X',type:'INTEGER'},{name:'Y',type:'INTEGER'},
  ],[
    {id:'set',kind:'assign',target:'X',expression:integer(5)},
    {id:'bad',kind:'assign',target:'Y',expression:bin('DIV',name('X'),integer(0))},
    {id:'after',kind:'write',expression:name('Y')},
  ]));
  const prior=m.step();
  assert.equal(prior.status,'ready');
  assert.equal(prior.memory.X,5);
  assert.equal(prior.memory.Y,null);
  const failed=m.step();
  expectError(failed,'DIVISION_BY_ZERO','bad');
  assert.deepEqual(failed.memory,prior.memory);
  assert.deepEqual(failed.steps,prior.steps);
  assert.equal(failed.steps.length,1);
  assert.deepEqual(m.step(),failed);
  assert.deepEqual(m.runUntilPause([9]),failed);

  const overflow=createMachine(program([
    {name:'X',type:'INTEGER'},{name:'Y',type:'INTEGER'},
  ],[
    {id:'set',kind:'assign',target:'X',expression:integer(1)},
    {id:'bad',kind:'assign',target:'Y',expression:bin('+',name('X'),integer(Number.MAX_SAFE_INTEGER))},
  ]));
  const beforeOverflow=overflow.step();
  assert.equal(beforeOverflow.memory.X,1);
  const overflowFault=overflow.step();
  expectError(overflowFault,'INVALID_INTEGER','bad');
  assert.deepEqual(overflowFault.memory,beforeOverflow.memory);
  assert.deepEqual(overflowFault.steps,beforeOverflow.steps);
  assert.equal(overflowFault.memory.Y,null);
});
