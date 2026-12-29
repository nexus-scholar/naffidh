import {mount} from './app.tsx';
const editor=mount();
// Only accept an exercise bundled by the host page. Consume the fragment
// once so returning home or refreshing cannot reopen the exercise.
const key=location.hash==='#exercise=speed'?'speed':
  location.hash==='#exercise=grade'?'grade':null;
const exercise=key && document.querySelector<HTMLTemplateElement>('#lesson-'+key);
if(exercise){
  history.replaceState(null,'',location.pathname+location.search);
  editor.openProject(exercise.content.textContent!);
}
