import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialViewState, transition} from '../src/editors/view-state.ts';

const opened=(phone:boolean)=>transition(initialViewState(phone),{type:'open',view:'diagram'});

test('Home stays neutral across resizes until a project opens',()=>{
  const home=initialViewState(false);
  assert.equal(home.mode,'home');
  assert.equal(transition(home,{type:'mode',mode:'run'}),home);
  assert.equal(transition(home,{type:'view',view:'source'}),home);
  const phone=transition(home,{type:'phone',phone:true});
  assert.deepEqual(phone,{mode:'home',view:'diagram',phone:true});
  assert.deepEqual(transition(phone,{type:'open',view:'source'}),{mode:'edit',view:'source',phone:true});
});

test('initial state and transitions preserve unrelated state without mutation',()=>{
  const initial=opened(false);
  assert.deepEqual(initial,{view:'diagram',mode:'edit',phone:false});

  const running=transition(initial,{type:'mode',mode:'run'});
  assert.deepEqual(running,{view:'diagram',mode:'run',phone:false});
  assert.deepEqual(initial,{view:'diagram',mode:'edit',phone:false});
  assert.notEqual(running,initial);

  const source=transition(running,{type:'view',view:'source'});
  assert.deepEqual(source,{view:'source',mode:'run',phone:false});
  assert.deepEqual(running,{view:'diagram',mode:'run',phone:false});
});

test('phone layout normalizes split, while source editing keeps source visible',()=>{
  const desktopSplit=transition(opened(false),{type:'view',view:'split'});
  assert.deepEqual(desktopSplit,{view:'split',mode:'edit',phone:false});

  const phoneSplit=transition(opened(true),{type:'view',view:'split'});
  assert.deepEqual(phoneSplit,{view:'diagram',mode:'edit',phone:true});

  const draft=transition(opened(false),{type:'mode',mode:'source'});
  assert.deepEqual(draft,{view:'source',mode:'source',phone:false});
  assert.deepEqual(transition(draft,{type:'view',view:'diagram'}),draft);
  assert.equal(transition(draft,{type:'view',view:'split'}),draft);
  const splitDraft=transition(desktopSplit,{type:'mode',mode:'source'});
  assert.deepEqual(splitDraft,{view:'split',mode:'source',phone:false});
  assert.deepEqual(transition(splitDraft,{type:'phone',phone:true}),
    {view:'source',mode:'source',phone:true});

  const mobileDraft=transition(opened(true),{type:'mode',mode:'source'});
  assert.deepEqual(mobileDraft,{view:'source',mode:'source',phone:true});
  assert.deepEqual(transition(mobileDraft,{type:'view',view:'diagram'}),mobileDraft);
});

test('resizing preserves mode and opening resets to edit while retaining phone',()=>{
  const source=transition(opened(false),{type:'mode',mode:'source'});
  const resized=transition(source,{type:'phone',phone:true});
  assert.deepEqual(resized,{view:'source',mode:'source',phone:true});

  const restored=transition(resized,{type:'open',view:'split'});
  assert.deepEqual(restored,{view:'diagram',mode:'edit',phone:true});
  const openedSource=transition(restored,{type:'open',view:'source'});
  assert.deepEqual(openedSource,{view:'source',mode:'edit',phone:true});
});

test('no-op actions return the same state object',()=>{
  const state=opened(false);
  assert.equal(transition(state,{type:'view',view:'diagram'}),state);
  assert.equal(transition(state,{type:'mode',mode:'edit'}),state);
  assert.equal(transition(state,{type:'phone',phone:false}),state);
  const draft=transition(state,{type:'mode',mode:'source'});
  assert.equal(transition(draft,{type:'view',view:'diagram'}),draft);
});
