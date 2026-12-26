import {useLayoutEffect,useMemo,useRef,useState} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';
import {instructionDraft,type InstructionFields} from '../editors/instruction-draft.ts';
import type {InstructionRequest} from '../editors/controls.ts';
import {DialogFrame} from './dialog-frame.tsx';
import {ExpressionKeypad} from './expression-keypad.tsx';

export function InstructionDialog({request,phone,close}:{request:InstructionRequest;phone:boolean;close:()=>void}){
  const {project,kind,index,existing,scope,commit}=request;
  const draft=useMemo(()=>instructionDraft(project,kind,index,existing,scope),[request]);
  const [fields,setFields]=useState<InstructionFields>({
    target:draft.initialTarget,fresh:'',expression:existing?.expression??(kind==='for'?'1':''),upper:existing?.upper??'',
  });
  const [error,setError]=useState('');
  const fresh=useRef<HTMLInputElement>(null);
  const expression=useRef<HTMLInputElement>(null);
  const bound=useRef<HTMLInputElement>(null);
  const result=useMemo(()=>draft.evaluate(fields),[draft,fields]);
  const hasTarget=kind==='read'||kind==='assign'||kind==='for';
  const condition=kind==='if'||kind==='while';
  const title=phone?ui[kind]:`${existing?ui.editInstruction:ui.insertInstruction} · ${index+1} · ${ui[kind]}`;

  function change(patch:Partial<InstructionFields>){
    setError('');
    setFields(previous=>({...previous,...patch}));
  }
  useLayoutEffect(()=>{
    if(!fields.target)fresh.current?.focus();
  },[fields.target]);

  function submit(){
    if(!result.next){
      setError(result.error);
      if(result.focus)({fresh,expression,upper:bound})[result.focus].current?.focus();
      return;
    }
    commit(result.next);
    close();
  }

  const destination=hasTarget&&<div class="destination">
    <label for={draft.writable.length?'target':'new-target'}>{kind==='for'?ui.counter:kind==='read'?ui.where:ui.destination}</label>
    <select id="target" dir="ltr" hidden={!draft.writable.length} value={fields.target}
      data-initial={kind==='read'&&!!fields.target} onChange={e=>change({target:e.currentTarget.value})}>
      {draft.writable.map(name=><option key={name} value={name}>{name} · {draft.types.get(name.toUpperCase())}</option>)}
      <option value="">{ui.newVariable}</option>
    </select>
    <input id="new-target" ref={fresh} dir="ltr" maxLength={32} autoComplete="off" hidden={!!fields.target}
      aria-describedby="feedback" aria-label={ui.variableName} placeholder={draft.sampleName} data-initial={!fields.target}
      value={fields.fresh} onInput={e=>change({fresh:e.currentTarget.value})}/>
  </div>;
  const expr=kind!=='read'&&<label>{condition?ui.condition:kind==='for'?ui.from:ui.expression}
    <input id="expression" dir="ltr" ref={expression} spellcheck={false} autoComplete="off" maxLength={256}
      aria-describedby="feedback" aria-invalid={kind==='for'?undefined:result.warning} placeholder={draft.placeholder}
      data-initial={!hasTarget||!!fields.target} value={fields.expression} onInput={e=>change({expression:e.currentTarget.value})}/>
  </label>;
  return <DialogFrame title={title} notation={kind==='assign'?'←':kind.toUpperCase()} error={error}
    confirmLabel={result.keepDraft?ui.keepDraft:ui.confirm} onConfirm={submit} close={close}>
    {kind==='assign'?<div class="assignment">{destination}<b>←</b>{expr}</div>
      :kind==='for'?<>{destination}<div class="field-pair">{expr}
        <label>{ui.through}<input id="upper" ref={bound} dir="ltr" autoComplete="off" spellcheck={false} maxLength={256}
          placeholder="N" value={fields.upper} onInput={e=>change({upper:e.currentTarget.value})}/></label>
      </div></>:<>{destination}{expr}</>}
    {kind!=='read'&&kind!=='for'&&<ExpressionKeypad names={project.names} input={expression} onChange={expression=>change({expression})}/>}
    <output dir="ltr">{result.preview}</output>
    <small id="feedback" aria-live="polite" class={result.warning?'warning':''}>{result.feedback}</small>
  </DialogFrame>;
}
