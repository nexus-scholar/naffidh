import type {Expression, Fault, Literal, Primitive, Value} from './model.ts';
import {parseIntegerInput} from './integer-input.ts';

export class Problem extends Error {
  code:Fault;
  variable?:string;
  constructor(code:Fault,variable?:string){super(code);this.code=code;this.variable=variable;}
}
const literalTypes:Record<Literal['kind'],Primitive>={
  integer:'INTEGER',real:'REAL',boolean:'BOOLEAN',char:'CHAR',string:'STRING',
};
export const literalType=(literal:Literal)=>literalTypes[literal.kind];
export const compatible=(target:Primitive,source:Primitive)=>
  target===source || (target==='REAL' && source==='INTEGER');
const numeric=(type:Primitive)=>type==='INTEGER'||type==='REAL';
function requireType(ok:boolean):asserts ok{
  if(!ok)throw new Problem('TYPE_MISMATCH');
}
export function checked(type:Primitive,value:Value):Value {
  switch(type){
    case 'INTEGER':
    case 'REAL':
      requireType(typeof value==='number');
      if(type==='INTEGER'&&!Number.isSafeInteger(value))throw new Problem('INVALID_INTEGER');
      if(!Number.isFinite(value))throw new Problem('INVALID_REAL');
      return value===0?0:value;
    case 'BOOLEAN':
      requireType(typeof value==='boolean');
      return value;
    case 'CHAR':
    case 'STRING':
      requireType(typeof value==='string');
      if(/[\u0000-\u001f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u.test(value)
        ||(type==='CHAR'?[...value].length!==1:[...value].length>256))throw new Problem('INVALID_TEXT');
      return value;
  }
}

export function parseInput(type:Primitive,raw:string):Value|null{
  if(type==='INTEGER')return parseIntegerInput(raw);
  if(type==='BOOLEAN'){
    const word=raw.trim().toUpperCase();
    return word==='TRUE'?true:word==='FALSE'?false:null;
  }
  if(type==='REAL'){
    const text=raw.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[٫,]/g,'.');
    if(!/^[+-]?\d+(?:\.\d+)?$/.test(text))return null;
    return Number.isFinite(Number(text))?Number(text):null;
  }
  try{return checked(type,raw);}catch(error){if(error instanceof Problem)return null;throw error;}
}

export type Types=ReadonlyMap<string,Primitive>;
// Check both operands even when evaluation will short-circuit.
export function infer(e:Expression,types:Types,cache?:Map<Expression,Primitive>):Primitive{
  const type=resolveType(e,types,cache);
  cache?.set(e,type);
  return type;
}
function resolveType(e:Expression,types:Types,cache?:Map<Expression,Primitive>):Primitive{
  if(e.kind==='name'){
    const type=types.get(e.name.toUpperCase());
    if(!type)throw new Problem('UNDECLARED');
    return type;
  }
  if(e.kind==='unary'){
    const operand=infer(e.operand,types,cache);
    requireType(e.op==='NOT'?operand==='BOOLEAN':numeric(operand));
    return operand;
  }
  if(e.kind!=='binary'){
    const type=literalType(e);
    checked(type,e.value);
    return type;
  }
  const a=infer(e.left,types,cache),b=infer(e.right,types,cache);
  const numbers=numeric(a)&&numeric(b);
  switch(e.op){
    case 'AND':case 'OR':requireType(a==='BOOLEAN'&&b==='BOOLEAN');return 'BOOLEAN';
    case '=':case '<>':requireType(a===b||numbers);return 'BOOLEAN';
    case '<':case '<=':case '>':case '>=':requireType(numbers);return 'BOOLEAN';
    case 'DIV':case 'MOD':requireType(a==='INTEGER'&&b==='INTEGER');return 'INTEGER';
    case '/':requireType(numbers);return 'REAL';
    case '^':
      requireType(numbers);
      return a==='INTEGER'&&e.right.kind==='integer'&&e.right.value>=0?'INTEGER':'REAL';
    case '+':if(a==='STRING'&&b==='STRING')return 'STRING';
      requireType(numbers);return a==='REAL'||b==='REAL'?'REAL':'INTEGER';
    case '-':case '*':
      requireType(numbers);return a==='REAL'||b==='REAL'?'REAL':'INTEGER';
  }
}

/** Infer first, then evaluate only visited operands. Check every intermediate result. */
export function evaluate(expr:Expression,types:Types,lookup:(name:string)=>Value|null,target?:Primitive):Value{
  const resolved=new Map<Expression,Primitive>();
  const type=infer(expr,types,resolved);
  if(target)requireType(compatible(target,type));
  function visit(e:Expression):Value{
    if(e.kind==='name'){
      const value=lookup(e.name);
      if(value===null)throw new Problem('UNINITIALIZED',e.name);
      return value;
    }
    if(e.kind==='unary'){
      const value=visit(e.operand);
      if(e.op==='NOT')return !value;
      return e.op==='-'?checked(resolved.get(e)!,-Number(value)):value;
    }
    if(e.kind!=='binary')return checked(literalType(e),e.value);
    const a=visit(e.left);
    if(e.op==='AND')return a&&visit(e.right);
    if(e.op==='OR')return a||visit(e.right);
    const b=visit(e.right);
    if(e.op==='=')return a===b;
    if(e.op==='<>')return a!==b;
    if(e.op==='+'&&typeof a==='string')return checked('STRING',a+b);
    requireType(typeof a==='number'&&typeof b==='number');
    if(b===0&&['/','DIV','MOD'].includes(e.op))throw new Problem('DIVISION_BY_ZERO');
    switch(e.op){
      case '<':return a<b;
      case '<=':return a<=b;
      case '>':return a>b;
      case '>=':return a>=b;
      case 'DIV':return checked('INTEGER',Number(BigInt(a)/BigInt(b)));
      case 'MOD':return checked('INTEGER',a%b);
      case '/':return checked('REAL',a/b);
      case '+':return checked(resolved.get(e)!,a+b);
      case '-':return checked(resolved.get(e)!,a-b);
      case '*':return checked(resolved.get(e)!,a*b);
      case '^':return checked(resolved.get(e)!,a**b);
    }
  }
  return visit(expr);
}
