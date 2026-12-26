import type { Fault, Memory, Program, Step, Primitive, Value } from './model.ts';
import {checked,evaluate,literalType,Problem,infer,compatible} from './values.ts';
import { invalidNodeId,statements,counterViolation } from './identity.ts';

const reserved = new Set(`ALGORITHM CONST VAR INTEGER REAL BOOLEAN CHAR STRING BEGIN END
READ WRITE IF THEN ELSE ENDIF WHILE DO ENDWHILE FOR TO ENDFOR TRUE FALSE AND OR NOT DIV MOD`.split(/\s+/));

export function validName(name:string) {
  return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) && !reserved.has(name.toUpperCase());
}

type Phase =
  | { status:'ready'; nodeId:string }
  | { status:'waiting'; nodeId:string; target:string; type:Primitive; code:'INPUT_REQUIRED' }
  | { status:'done' }
  | { status:'error'|'limited'; nodeId:string|null; code:Fault; variable?:string };

export const STEP_LIMIT=1000;
export type MachineState = Readonly<Phase & {memory:Memory; steps:readonly Step[]}>;

// Programs consist of plain objects, arrays and primitives. Copy the instruction
// tree once, keeping NaN/Infinity intact for numeric diagnostics.
function snapshotCode<T>(value:T):T{
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map(snapshotCode) as T;
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,snapshotCode(v)])) as T;
}

/** A machine owns one execution of a validated program. No UI or timers. */
export function createMachine(program: Program) {
  const steps: Step[] = [];
  const memory = new Map<string, Value | null>();
  const types=new Map<string,Primitive>();
  const constants=new Set<string>();
  const snapshot = () => Object.freeze(Object.fromEntries(memory));
  let nodeId: string | null = null;
  type Frame={body:Program['body'];pc:number;loop?:{upper:number;increment:boolean;passes:number}};
  const body=snapshotCode(program.body);
  const stack:Frame[]=[{body,pc:0}];
  let committed:Memory = snapshot();
  let phase:Phase = {status:'done'};
  function fail(error:unknown){
    if (!(error instanceof Problem)) throw error;
    phase = {status:error.code==='STEP_LIMIT'?'limited':'error',code:error.code,nodeId,
      ...(error.variable?{variable:error.variable}:{})};
  }

  // Expose a pending READ without consuming it or evaluating the next expression.
  function prepare(){
    while(stack.length&&stack[stack.length-1].pc>=stack[stack.length-1].body.length)stack.pop();
    const frame=stack[stack.length-1];
    if(!frame){phase={status:'done'};return;}
    const next=frame.body[frame.pc];
    nodeId=next.id;
    if(steps.length>=STEP_LIMIT)throw new Problem('STEP_LIMIT');
    if(next.kind==='read'){
      phase={status:'waiting',nodeId,target:next.target,type:destination(next.target),code:'INPUT_REQUIRED'};
    }else phase={status:'ready',nodeId};
  }
  function lookup(name: string) {
    const value = memory.get(name.toUpperCase());
    if (value === undefined) throw new Problem('UNDECLARED');
    return value;
  }
  function destination(name:string){
    const key=name.toUpperCase();
    if(constants.has(key))throw new Problem('CONSTANT_TARGET');
    const type=types.get(key);
    if(!type)throw new Problem('UNDECLARED');
    return type;
  }
  try {
    for(const {name,literal} of program.constants??[]){
      const key=name.toUpperCase();
      if(!validName(name))throw new Problem('INVALID_NAME');
      if(memory.has(key))throw new Problem('DUPLICATE_NAME');
      constants.add(key);
      types.set(key,literalType(literal));
      memory.set(key,checked(literalType(literal),literal.value));
    }
    for (const variable of program.variables) {
      const key = variable.name.toUpperCase();
      if (!validName(variable.name))
        throw new Problem('INVALID_NAME');
      if (memory.has(key)) throw new Problem('DUPLICATE_NAME');
      types.set(key,variable.type);
      memory.set(key, null);
    }
    const invalid = invalidNodeId(statements(body));
    if (invalid !== undefined) {
      nodeId = invalid;
      throw new Problem('INVALID_ID');
    }
    committed = snapshot();
    // Check both arms without reading memory or performing arithmetic.
    // Preserve the existing sequential API's fault timing for straight-line programs.
    const violation=counterViolation(body);
    if(violation!==undefined){nodeId=violation;throw new Problem('PROTECTED_COUNTER');}
    if(body.some(s=>s.kind==='if'||'body' in s))for(const s of statements(body)){
      nodeId=s.id;
      if(s.kind==='read'){destination(s.target);continue;}
      if(s.kind==='for'){
        if(destination(s.counter)!=='INTEGER'||infer(s.lower,types)!=='INTEGER'||infer(s.upper,types)!=='INTEGER')
          throw new Problem('TYPE_MISMATCH');
        continue;
      }
      const type=infer('condition' in s?s.condition:s.expression,types);
      if(('condition' in s&&type!=='BOOLEAN')||
         (s.kind==='assign'&&!compatible(destination(s.target),type)))throw new Problem('TYPE_MISMATCH');
    }
    prepare();
  } catch(error){fail(error);}

  /** The parent frame stays on its loop header until a false test commits.
   * Each visit performs exactly one operation, even with an empty body. */
  function loopStep(frame:Frame,s:Extract<Program['body'][number],{kind:'for'|'while'}>){
    const before=committed;
    let value:Value,phase:NonNullable<Step['phase']>;
    const key=s.kind==='for'?s.counter.toUpperCase():'';
    if(s.kind==='for'&&!frame.loop){
      value=evaluate(s.lower,types,lookup,'INTEGER');
      const upper=evaluate(s.upper,types,lookup,'INTEGER') as number;
      frame.loop={upper,increment:false,passes:0};
      phase='init';
    }else if(s.kind==='for'&&frame.loop!.increment){
      value=checked('INTEGER',(lookup(key) as number)+1);
      frame.loop!.increment=false;phase='increment';
    }else{
      phase='test';
      value=s.kind==='while'?evaluate(s.condition,types,lookup,'BOOLEAN')
        :(lookup(key) as number)<=frame.loop!.upper;
      frame.loop??={upper:0,increment:false,passes:0};
      if(value){
        frame.loop.passes++;
        frame.loop.increment=s.kind==='for';
        if(s.body.length)stack.push({body:s.body,pc:0});
      }
    }
    if(phase!=='test'){
      memory.set(key,value);committed=snapshot();
    }
    steps.push(Object.freeze({nodeId:s.id,kind:s.kind,before,after:committed,value,output:null,
      phase,iteration:frame.loop!.passes}));
    if(phase==='test'&&!value){delete frame.loop;frame.pc++;}
  }
  function advance(input?:Value){
    try {
      const frame=stack[stack.length-1];
      const statement=frame.body[frame.pc];
      if(statement.kind==='for'||statement.kind==='while'){
        loopStep(frame,statement);prepare();return;
      }
      const before = committed;
      const value=statement.kind==='read'?checked(destination(statement.target),input!)
        :statement.kind==='if'?evaluate(statement.condition,types,lookup,'BOOLEAN')
        :evaluate(statement.expression,types,lookup,statement.kind==='assign'?destination(statement.target):undefined);
      if (statement.kind === 'read'||statement.kind==='assign') {
        memory.set(statement.target.toUpperCase(), value);
        committed = snapshot();
      }
      frame.pc++;
      let branch:Step['branch'];
      if(statement.kind==='if'){
        const body=value?statement.thenBody:statement.elseBody;
        branch=value?'then':body?'else':'skip';
        if(body?.length)stack.push({body,pc:0});
      }
      steps.push(Object.freeze({ nodeId:statement.id, kind: statement.kind, before, after: committed, value,...(branch?{branch}:{}),
        output: statement.kind === 'write' ? value : null }));
      prepare();
    } catch(error){fail(error);}
  }

  function getState():MachineState{
    return Object.freeze({...phase,memory:committed,steps:Object.freeze(steps.slice())});
  }
  function step(){
    if(phase.status==='ready')advance();
    return getState();
  }
  function provideInput(value:Value){
    if(phase.status!=='waiting')throw new Error('No pending READ');
    advance(value);
    return getState();
  }
  function runUntilPause(inputs:readonly Value[]=[]){
    let index=0;
    while(phase.status==='ready'||phase.status==='waiting'){
      if(phase.status==='waiting'){
        if(index>=inputs.length)break;
        advance(inputs[index++]);
      }else advance();
    }
    return getState();
  }
  return {getState,step,provideInput,runUntilPause};
}
