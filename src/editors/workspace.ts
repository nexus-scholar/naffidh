import {compiler, type Locale} from '../i18n/compiler.ts';
import {validName} from '../core/run.ts';
import {primitives} from '../core/model.ts';
import type {Expression,Literal,Primitive,Program,Statement} from '../core/model.ts';
import {compatible,infer,literalType,Problem} from '../core/values.ts';
import {parseTypedExpression} from '../language/parse-expression.ts';
import {expressionText,literalText} from '../language/print.ts';
import {arm,outline,loop,type Block} from './structure.ts';
import {counterViolation} from '../core/identity.ts';

/** One name's declaration. A present `literal` marks a constant raw source string;
 * `auto` marks a variable whose type the inference module may still revise. */
export type Declaration={type:Primitive;literal?:string;auto?:true};
export type Project={name:string;names:string[];declarations?:Declaration[];blocks:Block[]};

/** The full declaration array for `names`; entries missing from the project default to INTEGER. */
export function declarations(p:Project):Declaration[]{
  return p.names.map((_,i)=>p.declarations?.[i]??{type:'INTEGER'});
}

/** Constants lead the names, matching the memory order used during execution. */
export function fromProgram(p:Program):Project {
  const constants=p.constants??[];
  const list:Declaration[]=[
    ...constants.map(c=>({type:literalType(c.literal),literal:literalText(c.literal)})),
    ...p.variables.map(v=>({type:v.type})),
  ];
  const typed=constants.length>0||p.variables.some(v=>v.type!=='INTEGER');
  const blocks:Block[]=[];
  function append(body:readonly Statement[],scope?:string){
    for(const s of body){
      const id=`b${blocks.length+1}`;
      blocks.push({id,kind:s.kind,target:'target' in s?s.target:s.kind==='for'?s.counter:'',
        expression:s.kind==='read'?'':expressionText('condition' in s?s.condition:s.kind==='for'?s.lower:s.expression),
        ...(s.kind==='for'?{upper:expressionText(s.upper)}:{}),...(scope?{scope}:{})});
      if('body' in s)append(s.body,arm(id,'body'));
      if(s.kind==='if'){
        append(s.thenBody,arm(id,'then'));append(s.elseBody??[],arm(id,'else'));
      }
    }
  }
  append(p.body);
  return {name:p.name,names:[...constants.map(c=>c.name),...p.variables.map(v=>v.name)],
    ...(typed?{declarations:list}:{}),
    blocks};
}
export const identifier=(n:unknown):n is string=>typeof n==='string'&&n.length<=32&&validName(n);
const upper=(n:string)=>n.toUpperCase();
export function available(names:string[],n:string){
  return identifier(n)&&!names.some(v=>upper(v)===upper(n));
}
// Rewrite whole identifiers only outside quoted text, so string and char literals keep their spelling.
function substitute(text:string,old:string,name:string){
  return text.replace(/'(?:[^']*)'|"(?:[^"]*)"|[A-Za-z_][A-Za-z_0-9]*/g,t=>
    t[0]==="'"||t[0]==='"'?t:upper(t)===upper(old)?name:t);
}
export function references(p:Project,n:string){
  return p.blocks.flatMap((b,i)=>upper(b.target)===upper(n)||[b.expression,b.upper??''].some(t=>substitute(t,n,'')!==t)?[i+1]:[]);
}
export function rename(p:Project,old:string,name:string):Project|null {
  const i=p.names.findIndex(v=>upper(v)===upper(old));
  if(i<0||!available(p.names.filter((_,j)=>i!==j),name))return null;
  const names=p.names.slice();
  names[i]=name;
  const blocks=p.blocks.map(b=>({...b,target:substitute(b.target,old,name),expression:substitute(b.expression,old,name),
    ...(b.upper!==undefined?{upper:substitute(b.upper,old,name)}:{})}));
  if(blocks.some(b=>b.expression.length>256||(b.upper?.length??0)>256))return null;
  return {...p,names,blocks};
}

/** Branches require v3. Keep sequential files readable by earlier Studio versions. */
export function encode(project:Project){return JSON.stringify({format:'flow-algo',version:project.blocks.some(loop)?4:project.blocks.some(b=>b.kind==='if')?3:project.declarations?2:1,project},null,2);}
// Control characters and bidi overrides are never valid in stored text.
export function controlled(text:string){
  return [...text].some(c=>{
    const code=c.codePointAt(0)!;
    return code<=0x1f||(code>=0x202a&&code<=0x202e)||(code>=0x2066&&code<=0x2069);
  });
}
// Parse drafts as data. Broken expressions may be saved; only compile produces executable statements.
export function decode(raw:string):Project|null {
  try {
    if(raw.length>500000)return null;
    const {format,version,project:p}=JSON.parse(raw);
    if(format!=='flow-algo'||![1,2,3,4].includes(version)||!identifier(p.name)||!Array.isArray(p.names)
      ||p.names.length>64||!p.names.every(identifier)||new Set(p.names.map(upper)).size!==p.names.length
      ||!Array.isArray(p.blocks)||p.blocks.length>256)return null;
    let list:Declaration[]|undefined;
    if(version===1||(version>=3&&p.declarations===undefined)){
      if(p.declarations!==undefined)return null;
    }else{
      if(!Array.isArray(p.declarations)||p.declarations.length!==p.names.length)return null;
      list=[];
      for(const entry of p.declarations){
        if(!entry||typeof entry!=='object'||Array.isArray(entry)||!primitives.includes(entry.type)
          ||Object.keys(entry).some(key=>key!=='type'&&key!=='literal'&&key!=='auto'))return null;
        if(entry.auto!==undefined&&entry.auto!==true)return null;
        if(entry.literal===undefined){
          // Inference marks variables only; a constant keeps its fixed type.
          list.push(entry.auto===true?{type:entry.type,auto:true}:{type:entry.type});
          continue;
        }
        if(typeof entry.literal!=='string'||entry.literal.length>256||controlled(entry.literal))return null;
        const literal=parseConstant(entry.literal);
        if(!literal||literalType(literal)!==entry.type)return null;
        list.push({type:entry.type,literal:entry.literal});
      }
    }
    const ids=new Set<string>();
    const blocks:Block[]=[];
    for(const {id,kind,target,expression,scope,upper:bound} of p.blocks){
      if(scope!==undefined&&(version<3||typeof scope!=='string'||!/^b\d{1,8}:(then|else|body)$/.test(scope)))return null;
      if(kind==='for'?typeof bound!=='string'||bound.length>256||controlled(bound):bound!==undefined)return null;
      if(typeof id!=='string'||!/^b[0-9]{1,8}$/.test(id)||ids.has(id)||!(['read','write','assign'].includes(kind)||version>=3&&kind==='if'||version===4&&['while','for'].includes(kind))
        ||typeof expression!=='string'||expression.length>256||controlled(expression)
        ||(kind==='read'&&expression!=='')||(kind==='write'||kind==='if'||kind==='while'?target!=='':!p.names.includes(target)))return null;
      if(kind!=='write'&&list?.[p.names.indexOf(target)]?.literal!==undefined)return null;
      ids.add(id);
      blocks.push({id,kind,target,expression,...(kind==='for'?{upper:bound}:{}),...(scope?{scope}:{})});
    }
    if(!outline(blocks)||(version===3&&!blocks.some(b=>b.kind==='if'))||(version===4&&!blocks.some(loop)))return null;
    return list?{name:p.name,names:p.names,blocks,declarations:list}:{name:p.name,names:p.names,blocks};
  }catch{return null;}
}

/** Fold a parsed constant expression into a literal value, keeping numeric signs. */
function constantLiteral(expression:Expression):Literal|null {
  if(expression.kind==='unary'){
    if(expression.op==='NOT')return null;
    const inner=constantLiteral(expression.operand);
    if(!inner||(inner.kind!=='integer'&&inner.kind!=='real'))return null;
    const value=expression.op==='-'?-inner.value:inner.value;
    if(inner.kind==='integer'&&!Number.isSafeInteger(value))return null;
    return {kind:inner.kind,value:value===0?0:value};
  }
  return expression.kind==='name'||expression.kind==='binary'?null:expression;
}
/** A constant's raw source text must parse to one literal with no names. */
export function parseConstant(text:string):Literal|null {
  const result=parseTypedExpression(text,[]);
  return result.ok?constantLiteral(result.expression):null;
}
const isolateOpen=String.fromCharCode(0x2066),isolateClose=String.fromCharCode(0x2069);
// Suggest a unique nearby spelling, never silently create or replace a reference.
function closeName(token:string,names:readonly string[]){
  const a=upper(token);
  if(a.length<3)return;
  const matches=names.filter(name=>{
    const b=upper(name);
    if(Math.abs(a.length-b.length)>1)return false;
    let i=0;while(i<a.length&&a[i]===b[i])i++;
    if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
    return a.slice(i+1)===b.slice(i+1)||
      (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
  });
  return matches.length===1?matches[0]:undefined;
}
export function diagnostic(text:string,issue:Extract<ReturnType<typeof parseTypedExpression>,{ok:false}>,names:readonly string[]=[],locale:Locale='ar'){
  const ui=compiler[locale];
  const token=text.slice(issue.start,issue.end);
  const suggestion=issue.code==='UNKNOWN_NAME'?closeName(token,names):undefined;
  const reason=token==='←'||token===':'&&text[issue.end]==='='?ui.expressionOnly
    :token==='='&&text[issue.start-1]==='='?ui.singleEquals
    :issue.code==='UNKNOWN_NAME'?ui.unknown(isolateOpen, token, isolateClose)+
      (suggestion?ui.suggest(isolateOpen, suggestion, isolateClose):'')
    :token===')'?ui.closing
    :ui[issue.code];
  return ui.position(reason, issue.start+1);
}
export function compile(p:Project,locale:Locale='ar'){
  const ui=compiler[locale];
  const fail=(index:number,message:string)=>({ok:false as const,index,message});
  if(!identifier(p.name)||!p.names.every(identifier)||new Set(p.names.map(upper)).size!==p.names.length)
    return fail(-1,ui.invalidNames);
  const list=declarations(p);
  const variables:{name:string;type:Primitive}[]=[];
  const constants:{name:string;literal:Literal}[]=[];
  for(const [i,name] of p.names.entries()){
    const declaration=list[i];
    if(!primitives.includes(declaration.type))return fail(-1,ui.invalidNames);
    if(declaration.literal===undefined){variables.push({name,type:declaration.type});continue;}
    const literal=typeof declaration.literal==='string'?parseConstant(declaration.literal):null;
    if(!literal||literalType(literal)!==declaration.type)return fail(-1,ui.CONSTANT_VALUE);
    constants.push({name,literal});
  }
  const types=new Map<string,Primitive>(p.names.map((name,i)=>[upper(name),list[i].type]));
  const body:Statement[]=[];
  if(!outline(p.blocks))return fail(-1,ui.branchOrder);
  const bodies=new Map<string,Statement[]>([['',body]]);
  function spelling(e:Expression):Expression{
    if(e.kind==='binary')return {...e,left:spelling(e.left),right:spelling(e.right)};
    if(e.kind==='unary')return {...e,operand:spelling(e.operand)};
    if(e.kind==='name')return {kind:'name',name:p.names.find(n=>upper(n)===upper(e.name))!};
    return e;
  }
  for(const [i,b] of p.blocks.entries()){
    const {kind,id,target}=b;
    const current=bodies.get(b.scope??'')!;
    if(kind==='read'||kind==='assign'||kind==='for'){
      const at=p.names.indexOf(target);
      if(at<0)return fail(i,ui.UNKNOWN_NAME);
      if(list[at].literal!==undefined)return fail(i,ui.CONSTANT_TARGET);
    }
    if(kind==='read'){current.push({kind,id,target});continue;}
    const result=parseTypedExpression(b.expression,p.names);
    if(!result.ok)return fail(i,diagnostic(b.expression,result,p.names,locale));
    const expression=spelling(result.expression);
    let source:Primitive;
    try{source=infer(expression,types);}
    catch(error){
      if(!(error instanceof Problem))throw error;
      return fail(i,error.code==='UNDECLARED'?ui.UNKNOWN_NAME:ui.TYPE_MISMATCH);
    }
    if(kind==='assign'&&!compatible(list[p.names.indexOf(target)].type,source))
      return fail(i,ui.TARGET_TYPE);
    if((kind==='if'||kind==='while')&&source!=='BOOLEAN')return fail(i,ui.booleanCondition);
    if(kind==='for'||kind==='while'){
      const inner:Statement[]=[];bodies.set(arm(id,'body'),inner);
      if(kind==='while')current.push({id,kind,condition:expression,body:inner});
      else{
        const high=parseTypedExpression(b.upper??'',p.names);
        if(!high.ok)return fail(i,diagnostic(b.upper??'',high,p.names,locale));
        try{
          if(source!=='INTEGER'||types.get(upper(target))!=='INTEGER'||infer(high.expression,types)!=='INTEGER')
            return fail(i,ui.integerBounds);
        }catch(error){if(error instanceof Problem)return fail(i,ui.TYPE_MISMATCH);throw error;}
        current.push({id,kind,counter:target,lower:expression,upper:spelling(high.expression),body:inner});
      }
    }else if(kind==='if'){
      const thenBody:Statement[]=[],elseBody:Statement[]=[];
      bodies.set(arm(id,'then'),thenBody);bodies.set(arm(id,'else'),elseBody);
      current.push({kind,id,condition:expression,thenBody,...(p.blocks.some(v=>v.scope===arm(id,'else'))?{elseBody}:{})});
    }else current.push(kind==='assign'?{kind,id,target,expression}:{kind,id,expression});
  }
  const program:Program={name:p.name,variables,...(constants.length?{constants}:{}),body};
  const violation=counterViolation(body);
  if(violation!==undefined)return fail(p.blocks.findIndex(b=>b.id===violation),ui.protectedCounter);
  return {ok:true as const,program};
}

export function history(initial:Project){
  let current=initial;
  const past:Project[]=[], future:Project[]=[];
  return {
    get current(){return current;},
    get canUndo(){return past.length>0;},
    get canRedo(){return future.length>0;},
    commit(next:Project){
      past.push(current);
      if(past.length>100)past.shift();
      current=next;
      future.length=0;
    },
    undo(){if(past.length){future.push(current);current=past.pop()!;}},
    redo(){if(future.length){past.push(current);current=future.pop()!;}},
  };
}
