import {useRef} from 'preact/hooks';
import {ui} from '../i18n/locale.ts';
import type {SessionPanel} from '../editors/controls.ts';
import {useModal} from './dialog-frame.tsx';

export function SessionDialog({panel}:{panel:SessionPanel}){
  const ref=useModal();
  const choices=useRef<HTMLSelectElement>(null);
  return <dialog ref={ref} id="sessions" aria-labelledby="session-title" inert={panel.ending}
    onCancel={event=>{event.preventDefault();panel.close();}}>
    <div class="dialog-title"><h2 id="session-title">{ui.sessions}</h2></div>
    <div class="session-body">
      <p id="session-info" role="status">{panel.info}</p>
      <div id="restore-panel" hidden={!panel.home||panel.shared}>
        <label>{ui.sessionKey} <input id="restore-key" autoComplete="off" dir="ltr" maxLength={12} inputMode="numeric"
          value={panel.code} onInput={event=>panel.changeCode(event.currentTarget.value)}/></label>
        <button id="lookup" onClick={panel.lookup}>{ui.lookup}</button>
        <div id="copies" hidden={!panel.copies.length}>
          <select id="snapshot" ref={choices} aria-label={ui.snapshot}>
            {panel.copies.map((text,i)=><option key={i} value={i}>{text}</option>)}
          </select>
          <button id="restore" class="primary" onClick={()=>panel.restore?.(choices.current!.selectedIndex)}>{ui.restore}</button>
        </div>
      </div>
      <div id="manage-panel" hidden={panel.home}>
        <p id="session-key" dir="ltr">{panel.sessionKey}</p>
        <p>{ui.verifyHint}</p>
        <button id="export-copy" disabled={panel.editing} onClick={panel.exportCopy}>{ui.exportFile}</button>
        <label>{ui.chooseFile} <input id="verify" type="file" accept=".flow,application/json"
          data-initial={panel.focusVerify} disabled={panel.editing} onChange={event=>{
            const input=event.currentTarget,file=input.files?.[0];
            input.value='';
            if(file)panel.verifyFile(file);
          }}/></label>
        <p id="verification" role="status">{panel.verification}</p>
        <button id="end-session" onClick={panel.end}>{ui.endSession}</button>
      </div>
      <p id="session-error" role="alert">{panel.error}</p>
      <button id="session-close" onClick={panel.close}>{ui.close}</button>
    </div>
  </dialog>;
}
