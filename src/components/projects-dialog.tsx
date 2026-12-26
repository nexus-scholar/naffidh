import {ui,locale} from '../i18n/locale.ts';
import type {ProjectsPanel} from '../editors/controls.ts';
import {useModal} from './dialog-frame.tsx';

export function ProjectsDialog({panel,home,goHome}:{panel:ProjectsPanel;home:boolean;goHome:()=>void}){
  const ref=useModal();
  const showAdvanced=!panel.shared||!home;
  return <dialog ref={ref} id="projects-dialog" aria-labelledby="projects-heading"
    onCancel={event=>{event.preventDefault();panel.close();}}>
    <div class="projects-dialog">
      <div class="dialog-title"><h2 id="projects-heading">{ui.projects}</h2></div>
      <div class="projects-content">
        <p class="projects-hint">{panel.shared?ui.sharedHint:ui.projectsHint}</p>
        {panel.busy&&<p class="projects-busy" role="status" aria-live="polite">{ui.loadingProjects}</p>}
        {panel.error&&<p class="projects-error" role="alert">{panel.error}</p>}
        {!panel.shared&&<section class="projects-list" aria-label={ui.projects} aria-busy={panel.busy}>
          {panel.items.length===0
            ? !panel.busy&&!panel.error&&<p class="projects-empty">{ui.noProjects}</p>
            : <ul>{panel.items.map(item=><li key={item.id} class="project-row" data-project-id={item.id}>
              <div class="project-info">
                <bdi class="project-name" dir="ltr">{item.name}</bdi>
                <time class="project-time" dateTime={new Date(item.time).toISOString()}>
                  {new Date(item.time).toLocaleString(locale)}
                </time>
                <div class="project-badges">
                  {item.id===panel.active&&<span class="project-badge current">{ui.currentProject}</span>}
                  {item.draft&&<span class="project-badge draft">{ui.draftBadge}</span>}
                  {item.damaged&&<span class="project-badge damaged">{ui.damaged}</span>}
                </div>
              </div>
              <div class="project-actions">
                <button type="button" data-open-project={item.id} aria-label={`${ui.open} ${item.name}`} disabled={panel.busy||item.id===panel.active}
                  onClick={()=>panel.open(item.id)}>{ui.open}</button>
                <button type="button" class="project-delete" data-delete-project={item.id}
                  aria-label={`${ui.deleteProject} ${item.name}`} disabled={panel.busy||item.id===panel.active} onClick={()=>panel.remove(item.id)}>
                  {ui.deleteProject}
                </button>
              </div>
            </li>)}</ul>}
        </section>}
      </div>
      <div class="projects-footer">
        {!home&&<button type="button" id="projects-home" disabled={panel.busy} onClick={goHome}>{ui.home}</button>}
        <button type="button" id="advanced-recovery" hidden={!showAdvanced} onClick={panel.advanced}>
          {ui.advancedRecovery}
        </button>
        <button type="button" id="projects-close" data-initial="true" onClick={panel.close}>{ui.close}</button>
      </div>
    </div>
  </dialog>;
}
