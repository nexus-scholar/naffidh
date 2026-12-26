import {useLayoutEffect,useMemo,useRef,useState} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';
import type {SourceActions} from '../editors/controls.ts';
import {highlightedLineCount,type SourceDraft} from '../editors/source-state.ts';
import {tokens} from '../editors/code-tokens.ts';
import {completion,indentation} from '../editors/code-assist.ts';

/** Keep native textarea history, selection and IME composition intact. The
 * overlay mirrors the text; it never writes a formatted value back. */
function insert(code:HTMLTextAreaElement,text:string){
  code.focus();
  if(!document.execCommand('insertText',false,text)){
    code.setRangeText(text,code.selectionStart,code.selectionEnd,'end');
    code.dispatchEvent(new Event('input',{bubbles:true}));
  }
}

function highlight(text:string,caret:number){
  const parts=[];
  let offset=0;
  for(const token of tokens(text,caret)){
    if(offset<token.start)parts.push(text.slice(offset,token.start));
    parts.push(<span key={token.start} class={token.kind+(token.matched?' matched':'')}>
      {text.slice(token.start,token.end)}
    </span>);
    offset=token.end;
  }
  parts.push(text.slice(offset));
  return parts;
}

export function CodeEditor({draft,actions}:{draft?:SourceDraft;actions:SourceActions}){
  const field=useRef<HTMLTextAreaElement>(null);
  const gutter=useRef<HTMLDivElement>(null);
  const paint=useRef<HTMLPreElement>(null);
  const [caret,setCaret]=useState(0);
  const [dismissed,dismiss]=useState(false);
  const text=draft?.text??'',issue=draft?.issue;
  const active=!!draft;
  const count=useMemo(()=>active?highlightedLineCount(text):0,[active,text]);
  const lines=useMemo(()=>Array.from({length:count},(_,index)=>
    <div key={index} class={issue?.line===index+1?'fault':undefined}>{index+1}</div>
  ),[count,issue?.line]);
  const painted=useMemo(()=>count?highlight(text,caret):null,[count,text,caret]);
  const suggestions=useMemo(()=>count&&!dismissed&&caret>=0?completion(text,caret):undefined,
    [count,text,caret,dismissed]);
  const suggest=!!suggestions?.words.length;

  function sync(){
    const {scrollLeft,scrollTop}=field.current!;
    gutter.current!.style.transform=`translateY(${-scrollTop}px)`;
    paint.current!.style.transform=`translate(${-scrollLeft}px,${-scrollTop}px)`;
  }
  function selection(){
    const code=field.current!;
    const next=code.selectionStart===code.selectionEnd?code.selectionEnd:-1;
    if(next!==caret){setCaret(next);dismiss(false);}
  }
  useLayoutEffect(()=>{
    // Seed only on open (also used for a recovered draft).
    const code=field.current!;
    if(!active){code.value='';return;}
    code.value=text;
    code.focus();
    code.setSelectionRange(0,0);
    code.scrollLeft=code.scrollTop=0;
    setCaret(0);dismiss(false);
  },[active]);
  useLayoutEffect(()=>{if(active)sync();},[active,text]);
  useLayoutEffect(()=>{
    if(!active)return;
    const code=field.current!;
    code.addEventListener('selectionchange',selection);
    return ()=>code.removeEventListener('selectionchange',selection);
  },[active,caret]);

  function locate(){
    if(!issue)return;
    const code=field.current!;
    code.focus();
    code.setSelectionRange(issue.start,issue.start+(issue.insertion?0:1));
    const lineHeight=parseFloat(getComputedStyle(code).lineHeight);
    code.scrollTop=(issue.line-1)*lineHeight-code.clientHeight/3;
    // The browser knows the width of the actual prefix, including tabs and
    // non-Latin strings. Use the painted text when it is available.
    code.scrollLeft=0;
    if(code.scrollWidth>code.clientWidth&&count){
      const walker=document.createTreeWalker(paint.current!,NodeFilter.SHOW_TEXT);
      let remaining=issue.start;
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        const length=node.nodeValue!.length;
        if(remaining>length){remaining-=length;continue;}
        const range=document.createRange();
        range.setStart(node,remaining);range.collapse(true);
        code.scrollLeft=range.getBoundingClientRect().left-paint.current!.getBoundingClientRect().left-code.clientWidth/3;
        break;
      }
    }
    selection();sync();
  }
  return <section id="code-pane" hidden={!active}>
    <div class="row">
      <button type="button" class="primary" id="apply-code" title="Ctrl+Enter" disabled={!!issue}
        onClick={()=>actions.finish(true)}>{ui.apply}</button>
      <button type="button" id="cancel-code" onClick={()=>actions.finish(false)}>{ui.cancel}</button>
    </div>
    <div id="code-surface" dir="ltr" class={count?'':'plain'}
      style={issue?{'--error-line':String(issue.line-1)}:undefined}>
      <div id="code-lines" aria-hidden="true" ref={gutter}>{lines}</div>
      <div id="code-window" aria-hidden="true"><pre id="code-paint" ref={paint}>{painted}</pre></div>
      <textarea id="code" ref={field} dir="ltr" wrap="off" spellcheck={false} autoCapitalize="off"
        autoComplete="off" autoCorrect="off" aria-label={ui.code} aria-describedby="code-note" aria-invalid={!!issue}
        onScroll={sync} onSelect={selection} onClick={selection} onKeyUp={selection}
        onInput={event=>{
          dismiss(false);selection();
          actions.change(event.currentTarget.value);
        }}
        onKeyDown={event=>{
          if(event.isComposing||event.ctrlKey||event.metaKey||event.altKey)return;
          if(event.key==='Enter'&&!event.shiftKey){
            event.preventDefault();
            const code=event.currentTarget;
            insert(code,'\n'+indentation(code.value,code.selectionStart));
          }else if(event.key==='Escape'&&suggest){
            event.preventDefault();event.stopPropagation();dismiss(true);
          }
        }}/>
    </div>
    <div id="suggestions" dir="ltr" role="group" aria-label={ui.suggestions} hidden={!suggest}>
      {suggestions?.words.map(word=><button type="button" key={word} onMouseDown={e=>e.preventDefault()}
        onClick={()=>{
          const code=field.current!;
          code.focus();code.setSelectionRange(suggestions.start,caret);
          insert(code,word);
        }}>{word}</button>)}
    </div>
    <div class={issue?'code-feedback invalid':'code-feedback'}>
      <div id="code-note" role="status">{issue?ui.sourceIssue(issue.line,issue.column,issue.message):ui.sourceValid}</div>
      <button type="button" id="locate-code" hidden={!issue} onClick={locate}>{ui.locate}</button>
    </div>
  </section>;
}
