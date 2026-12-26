import type {ComponentChildren} from 'preact';
import {useLayoutEffect,useRef} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';

// Open only when mounted. A resize or an autosave must leave the draft,
// scroll position and text selection intact. Closing restores native focus.
export function useModal(){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    const initial=dialog.querySelector<HTMLElement>('[data-initial="true"]');
    initial?.focus();
    if(initial instanceof HTMLInputElement&&initial.type==='text')initial.select();
    return ()=>dialog.close();
  },[]);
  return ref;
}

type Props={
  title:string;notation?:string;error?:string;confirmLabel?:string;
  close:()=>void;onConfirm?:()=>void;children:ComponentChildren;
};

export function DialogFrame({title,notation='',error,confirmLabel=ui.confirm,close,onConfirm,children}:Props){
  const ref=useModal();
  return <dialog ref={ref} aria-labelledby="heading" data-mode={notation}
    onCancel={event=>{event.preventDefault();close();}}>
    <div class="editor-dialog">
      <div class="dialog-title"><h2 id="heading">{title}</h2><bdi id="notation" dir="ltr">{notation}</bdi></div>
      <div id="fields" onKeyDown={event=>{
        // Keep confirmation local even in course frames without allow-forms.
        if(!onConfirm||event.key!=='Enter'||event.isComposing||event.defaultPrevented||
          !(event.target instanceof HTMLInputElement))return;
        event.preventDefault();
        onConfirm();
      }}>{children}</div>
      <div id="error" role="alert">{error}</div>
      <div class="actions">
        <button type="button" id="ok" class="primary" hidden={!onConfirm} onClick={onConfirm}>{confirmLabel}</button>
        <button type="button" id="cancel" onClick={close}>{ui.cancel}</button>
      </div>
    </div>
  </dialog>;
}
