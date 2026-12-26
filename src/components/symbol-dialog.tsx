import {useRef,useState} from 'preact/hooks';
import {ui,locale} from '../i18n/locale.ts';
import {primitives,type Primitive} from '../core/model.ts';
import {parseConstant, type Project,declarations,references,rename,available} from '../editors/workspace.ts';
import {literalType} from '../core/values.ts';
import {constantText,examples} from '../editors/dialog-tools.ts';
import {DialogFrame} from './dialog-frame.tsx';

export function SymbolDialog({project,old,constant,commit,close}:{
  project:Project;old:string;constant:boolean;commit:(next:Project)=>void;close:()=>void;
}){
  const index=project.names.indexOf(old);
  const list=declarations(project);
  const previous=list[index];
  const title=constant?(old?ui.editConstant:ui.addConstant):(old?ui.editVariable:ui.addVariable);
  const [name,setName]=useState(old);
  const [value,setValue]=useState(()=>{
    const initial=previous?.literal!==undefined?parseConstant(previous.literal):null;
    return constant?(initial?(initial.kind==='real'?previous.literal!:String(initial.value)):''):'';
  });
  const [type,setType]=useState<Primitive>(previous?.type??'INTEGER');
  const [automatic,setAutomatic]=useState(!!previous?.auto);
  const [error,setError]=useState('');
  const inputRef=useRef<HTMLInputElement>(null);
  const valueRef=useRef<HTMLInputElement>(null);

  function submit(){
    const trimmed=name.trim();
    if(!old&&project.names.length>=64){setError(ui.nameLimit);return;}
    const next=old?rename(project,old,trimmed):available(project.names,trimmed)?{...project,names:[...project.names,trimmed]}:null;
    const duplicate=project.names.find(n=>n!==old&&n.toUpperCase()===trimmed.toUpperCase());
    if(!next){
      inputRef.current?.focus();inputRef.current?.select();
      setError(duplicate?ui.duplicate(duplicate):ui.invalidName);
      return;
    }
    const literal=constant?constantText(type,value):null;
    if(constant){
      const parsed=literal===null?null:parseConstant(literal);
      if(!parsed||literalType(parsed)!==type){
        valueRef.current?.focus();setError(ui.checkValue(examples[type]));return;
      }
    }
    const updated=list.slice();
    updated[old?index:list.length]=literal===null?(automatic?{type,auto:true}:{type}):{type,literal};
    commit({...next,declarations:updated});
    close();
  }

  function update(){
    setError('');
  }
  const literal=constant?constantText(type,value):null;
  const invalidValue=constant&&value!==''&&literal===null;
  const refs=old?references(project,old):[];
  const refsText=refs.join(locale==='ar'?'، ':', ');

  const symbol=<label>{constant?ui.constantName:ui.variableName}
    <input id="symbol" data-initial="true" ref={inputRef} value={name} maxLength={32} dir="ltr"
      autoComplete="off" spellcheck={false} placeholder={constant?'PI':'X'} onInput={e=>{setName(e.currentTarget.value);update();}}/>
  </label>;
  return <DialogFrame title={title} notation={constant?'CONST':'VAR'} close={close} error={error} onConfirm={submit}>
    {constant?<div class="field-pair">
      {symbol}
      <label>{ui.value}<input id="literal" ref={valueRef} value={value} maxLength={254} dir="ltr"
        autoComplete="off" spellcheck={false} aria-invalid={invalidValue} placeholder={examples[type]}
        onInput={e=>{setValue(e.currentTarget.value);update();}}/></label>
    </div>:symbol}
    {old&&!constant&&<label class="row"><input type="checkbox" checked={automatic} onChange={e=>{setAutomatic(e.currentTarget.checked);update();}} />{ui.infer}</label>}
    <fieldset class="types"><legend>{ui.valueType}</legend>
      {primitives.map(primitive=><label key={primitive}>
        <input type="radio" name="primitive" value={primitive} checked={type===primitive} onChange={()=>{setType(primitive);setAutomatic(false);update();}} />
        <bdi dir="ltr">{primitive==='CHAR'?"'A'":primitive==='STRING'?'"Ab"':examples[primitive]}</bdi>{ui[primitive]}<small>{primitive}</small>
      </label>)}
    </fieldset>
    <small class={invalidValue?'warning':''}>{constant?(invalidValue?ui.checkValue(examples[type]):type==='STRING'||type==='CHAR'?ui.rawText:type==='BOOLEAN'?ui.booleanHint:ui.constantHint):ui.variableHint}</small>
    {constant&&<div class="keys" dir="ltr" hidden={type!=='BOOLEAN'}>{['TRUE','FALSE'].map(word=>
      <button key={word} type="button" aria-pressed={value.toUpperCase()===word} onClick={()=>{setValue(word);update();}}>{word}</button>)}</div>}
    <output dir="ltr">{constant?`${name.trim()||'?'} = ${literal??'?'}`:`${name.trim()||'?'} : ${automatic?'AUTO':type}`}</output>
    {old&&<>{refs.length>0&&ui.renameRefs(refsText)}<button type="button" onClick={()=>{
      if(refs.length){setError(ui.usedRefs(refsText));return;}
      commit({...project,names:project.names.filter(n=>n!==old),declarations:list.filter((_,i)=>i!==index)});
      close();
    }}>{constant?ui.deleteConstant:ui.deleteVariable}</button></>}
  </DialogFrame>;
}
