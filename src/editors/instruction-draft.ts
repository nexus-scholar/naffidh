import {ui,locale} from '../i18n/locale.ts';
import {statements} from '../core/identity.ts';
import type {Primitive} from '../core/model.ts';
import {compatible,infer,Problem} from '../core/values.ts';
import {parseTypedExpression} from '../language/parse-expression.ts';
import {instruction} from '../language/print.ts';
import {available,compile,controlled,declarations,diagnostic,type Project} from './workspace.ts';
import {resolveFlow} from './inference.ts';
import {outline,type Block} from './structure.ts';

export type InstructionFields={target:string;fresh:string;expression:string;upper:string};

export function instructionDraft(p:Project,kind:Block['kind'],index:number,existing:Block|undefined,scope:string){
  const hasTarget=kind==='read'||kind==='assign'||kind==='for';
  const condition=kind==='if'||kind==='while';
  const list=declarations(p);
  const types=new Map<string,Primitive>(p.names.map((n,i)=>[n.toUpperCase(),list[i].type]));
  const writable=p.names.filter((_,i)=>list[i].literal===undefined);
  const initialTarget=existing
    ?writable.find(n=>n===existing.target)??''
    :kind==='for'||list.every(d=>d.auto||d.literal!==undefined)?'':writable[0]??'';
  const sampleName=[kind==='for'?'I':kind==='read'?'X':'Y','N','A',...Array.from({length:65},(_,i)=>`X${i+1}`)]
    .find(name=>!types.has(name))!;
  const numeric=p.names.find(n=>['INTEGER','REAL'].includes(types.get(n.toUpperCase())!));
  const placeholder=condition?'X > 0':kind==='for'?'1':kind==='write'?(p.names.at(-1)??'7'):`${numeric??'3'} * 2`;
  const ids=new Set(p.blocks.map(block=>block.id));
  let number=1;
  while(ids.has(`b${number}`))number++;
  const id=existing?.id??`b${number}`;
  function evaluate(fields:InstructionFields){
    const destination=fields.target||fields.fresh.trim();
    const name=destination||'?';
    const text=fields.expression||'?';
    let preview=kind==='for'?`FOR ${name} ← ${text} TO ${fields.upper||'?'} DO`
      :kind==='while'?`WHILE ${text} DO`:kind==='if'?`IF ${text} THEN`
      :kind==='read'?`READ(${name})`:kind==='write'?`WRITE(${text})`:`${name} ← ${text}`;
    const known=writable.find(n=>n.toUpperCase()===destination.toUpperCase());
    const block:Block={id,kind,target:hasTarget?known??destination:'',
      expression:kind==='read'?'':fields.expression.trim(),
      ...(kind==='for'?{upper:fields.upper.trim()}:{}),...(scope?{scope}:{})};
    const blocks=p.blocks.slice();blocks.splice(index,existing?1:0,block);
    let draft:Project|null;
    if(!hasTarget||known)draft={...p,blocks};
    else if(!available(p.names,destination)||p.names.length>=64)draft=null;
    else draft={...p,blocks,names:[...p.names,destination],declarations:[...list,{type:'INTEGER',auto:true}]};

    let error='',focus:'fresh'|'expression'|'upper'|undefined;
    if(!existing&&p.blocks.length>=256)error=ui.blockLimit;
    else if(!draft){
      focus='fresh';
      if(kind==='read'&&/^READ\s*\(/i.test(destination))error=ui.readName;
      else if(p.names.some(n=>n.toUpperCase()===destination.toUpperCase()))error=ui.constantDestination;
      else error=p.names.length>=64?ui.nameLimit:ui.invalidName;
    }else if(controlled(block.expression)){error=ui.expressionSymbols;focus='expression';}
    else if(kind==='for'&&controlled(fields.upper)){error=ui.expressionSymbols;focus='upper';}
    else if(!outline(draft.blocks))error=ui.nesting;

    const resolved=draft?resolveFlow(draft):p;
    const defs=declarations(resolved);
    const active=new Map(resolved.names.map((n,i)=>[n.toUpperCase(),defs[i].type]));
    let feedback='',warning=false,keepDraft=false;
    if(kind==='for'){
      const result=draft&&compile(resolved,locale);
      const issue=result&&!result.ok&&result.index===index?result.message:'';
      feedback=issue||ui.incrementHint;
      warning=!!issue;keepDraft=!!issue;
    }else if(kind!=='read'){
      const parsed=parseTypedExpression(fields.expression,resolved.names);
      let valid=false;
      if(!parsed.ok)feedback=kind==='write'&&/^\s*write\s*\(/i.test(fields.expression)
        ?ui.insideOnly
        :fields.expression.trim()?diagnostic(fields.expression,parsed,resolved.names,locale):ui.expressionHint;
      else try{
        const sourceType=infer(parsed.expression,active);
        const dest=condition?'BOOLEAN':active.get(name.toUpperCase());
        valid=kind==='write'||!dest||compatible(dest,sourceType);
        feedback=valid?ui.validExpression(ui[sourceType]):ui.typeMismatch(sourceType,dest!);
      }catch(issue){
        if(!(issue instanceof Problem))throw issue;
        feedback=ui.operationTypes;
      }
      if(valid&&draft){
        const checked=compile(resolved,locale);
        if(checked.ok)preview=instruction([...statements(checked.program.body)][index]);
        else if(checked.index===index){valid=false;feedback=checked.message;}
      }
      if(!draft&&hasTarget){valid=false;feedback=destination?ui.invalidName:ui.destinationFirst;}
      if(!fields.expression.trim()&&kind==='assign')feedback=ui.rightSide(placeholder);
      if(!fields.expression.trim()&&kind==='write')feedback=ui.outputOnly(placeholder);
      warning=!valid&&!!fields.expression.trim();
      keepDraft=!valid;
    }else{
      const i=resolved.names.findIndex(n=>n.toUpperCase()===name.toUpperCase());
      feedback=i<0?ui.inputOnly(sampleName):`${defs[i].auto?ui.autoType:ui.type}: ${defs[i].type}`;
    }
    return {next:error?null:draft,error,focus,preview,feedback,warning,keepDraft};
  }
  return {writable,types,sampleName,initialTarget,placeholder,evaluate};
}
