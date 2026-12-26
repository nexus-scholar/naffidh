import {ui} from '../i18n/locale.ts';
import type {Program,Value,Primitive,Step,Memory} from '../core/model.ts';
import {createMachine,STEP_LIMIT} from '../core/machine.ts';
import {frame} from '../playback/frame.ts';
import {parseInput} from '../core/values.ts';
import {integerInput} from '../core/integer-input.ts';

export function display(value:Value|null){
  if(value===null)return '—';
  if(typeof value==='boolean')return value?'TRUE':'FALSE';
  return value===''?'""':String(value);
}
function hint(type:Primitive){
  return type==='BOOLEAN'?'TRUE / FALSE':ui[type];
}

type Inspection='memory'|'trace';
export type Execution={
  program:Program;history:readonly Step[];cursor:number;max:number;
  activeId:string|null;terminal?:'START'|'END';playing:boolean;
  prompt?:{target:string;type:Primitive;hint:string};generation:number;
  invalid:boolean;message:string;warning:boolean;fault:boolean;
  memory:Memory;output:readonly Value[];inspection?:Inspection;
  actions:{
    advance:(raw:string,control?:'play'|'step')=>void;
    editInput:()=>void;
    seek:(position:number)=>void;restart:()=>void;
    inspect:(panel?:Inspection)=>void;pause:()=>void;dispose:()=>void;
  };
};

/** One live machine, one playback clock. Only the completed prefix is public. */
export function runner(program:Program,present:(view:Execution)=>void){
  let machine=createMachine(program),trace=machine.getState();
  let cursor=0,generation=0,resumePlay=false,atStart=true;
  let timer:ReturnType<typeof setTimeout>|undefined,inspection:Inspection|undefined;
  let invalid='',range=false;
  const failed=()=>trace.status==='error'||trace.status==='limited';
  const frontier=()=>trace.steps.length+Number(failed());
  function stop(){
    clearTimeout(timer);
    timer=undefined;
    resumePlay=false;
  }
  function draw(){
    const max=frontier(),live=cursor===max;
    const prompt=live&&trace.status==='waiting'
      ?{target:trace.target,type:trace.type,hint:hint(trace.type)}:undefined;
    const fault=live&&(trace.status==='error'||trace.status==='limited')?trace:undefined;
    const done=live&&trace.status==='done';
    const state=frame(program,trace,cursor);
    const history=trace.steps.slice(0,state.visibleRows),last=history.at(-1);
    const activeId=live&&trace.status==='waiting'?trace.nodeId:fault?fault.nodeId:state.activeId;
    let message:string;
    if(fault){
      message=fault.code==='DIVISION_BY_ZERO'?ui.divideZero
        :fault.code==='INVALID_REAL'?ui.invalidReal
        :fault.code==='INVALID_TEXT'?ui.invalidText
        :fault.status==='limited'?ui.limited(STEP_LIMIT)
        :fault.code==='UNINITIALIZED'?ui.uninitialized(fault.variable??'؟'):ui.overflow;
    }else if(prompt)message=invalid||ui.inputHint(prompt.target,prompt.hint);
    else if(done)message=ui.done;
    else if(last?.phase)message=ui.phase(cursor,ui[last.phase],display(last.value));
    else message=live?ui.stepAt(cursor):ui.review(cursor,max);
    present({program,history,cursor,max,activeId,terminal:atStart?'START':done?'END':undefined,
      playing:timer!==undefined,prompt,generation,invalid:!!invalid,message,warning:!!fault||range,
      fault:!!fault,memory:state.memory,output:state.output,inspection,actions});
  }
  function seek(position:number){
    stop();
    inspection=undefined;
    cursor=Math.max(0,Math.min(position,frontier()));
    atStart=cursor===0;
    invalid='';range=false;
    draw();
  }
  function advance(raw:string,control?:'play'|'step'){
    if(inspection)return;
    if(control==='play'&&timer!==undefined){actions.pause();return;}
    const play=control?control==='play':resumePlay;
    const retry=!!invalid;
    invalid='';range=false;atStart=false;
    // Replay existing events first. Only the live edge may consume input.
    if(cursor<frontier())cursor++;
    else if(trace.status==='waiting'){
      const type=trace.type,value=parseInput(type,raw);
      if(value===null){
        resumePlay=play;
        // Step at START can invite the first READ. Enter always validates.
        if(cursor!==0||!control||raw||retry){
          range=type==='INTEGER'&&integerInput(raw)==='range';
          const example={INTEGER:'3',REAL:'3,5',BOOLEAN:'TRUE',CHAR:ui.charSample,STRING:ui.nameSample}[type];
          const advice=type==='INTEGER'&&/^[+-]?[0-9٠-٩]+[.,٫][0-9٠-٩]+$/.test(raw.trim())?ui.fraction:'';
          invalid=range?ui.range(Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER):ui.expected(hint(type),example,advice);
        }
        draw();return;
      }
      trace=machine.provideInput(value);
      generation++;
      cursor=frontier();
    }else if(trace.status==='ready'){
      trace=machine.step();
      cursor=frontier();
    }else return;
    stop();
    if(play&&(cursor<frontier()||trace.status==='ready'||trace.status==='waiting')){
      resumePlay=true;
      if(cursor<frontier()||trace.status==='ready')timer=setTimeout(()=>advance(''),550);
    }
    draw();
  }
  const actions:Execution['actions']={
    advance,seek,dispose:stop,
    editInput(){if(invalid){invalid='';range=false;draw();}},
    pause(){if(timer!==undefined||resumePlay){stop();draw();}},
    restart(){machine=createMachine(program);trace=machine.getState();generation++;seek(0);},
    inspect(panel){stop();inspection=panel;draw();},
  };
  draw();
}
