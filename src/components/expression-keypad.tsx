import type {RefObject} from 'preact';
import {useState} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';

const groups=[
  {label:'arithmetic',tokens:['+','-','*','/','DIV','MOD','^','()']},
  {label:'comparison',tokens:['=','<>','<','<=','>','>=']},
  {label:'logic',tokens:['AND','OR','NOT','TRUE','FALSE']},
  {label:'STRING',tokens:['""',"''"]},
] as const;

export function ExpressionKeypad({names,input,onChange}:{names:string[];input:RefObject<HTMLInputElement>;onChange:(text:string)=>void}){
  const [selected,setSelected]=useState(0);

  function insert(token:string){
    const expr=input.current;
    if(!expr)return;
    const start=expr.selectionStart!,end=expr.selectionEnd!;
    const pair=token==='""'||token==="''"||token==='()';
    const text=pair?token[0]+expr.value.slice(start,end)+token[1]
      :['AND','OR','DIV','MOD'].includes(token)?` ${token} `:token==='NOT'?'NOT ':token;
    if(expr.value.length+text.length-(end-start)<=expr.maxLength){
      expr.setRangeText(text,start,end,'end');
      if(pair)expr.setSelectionRange(start+1,end+1);
    }
    expr.focus();
    onChange(expr.value);
  }

  return <div class="keypad">
    {names.length>0&&<div class="keys symbols" dir="ltr">
      {names.map(name=><button key={name} type="button" onClick={()=>insert(name)}>{name}</button>)}
    </div>}
    <div class="key-groups">
      {groups.map(({label},index)=><button key={label} type="button" aria-pressed={selected===index}
        onClick={()=>setSelected(index)}>{ui[label]}</button>)}
    </div>
    <div class="operations">
      <div class="keys" dir="ltr">
        {groups[selected].tokens.map(token=><button key={token} type="button" onClick={()=>insert(token)}>{token}</button>)}
      </div>
    </div>
  </div>;
}
