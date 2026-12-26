import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveFlow} from '../src/editors/inference.ts';
import type {Project} from '../src/editors/workspace.ts';

function draft(expression:string):Project{
  return {name:'Demo',names:['X','Y'],declarations:[{type:'INTEGER',auto:true},{type:'INTEGER',auto:true}],
    blocks:[{id:'b1',kind:'read',target:'X',expression:''},
      {id:'b2',kind:'assign',target:'Y',expression}]};
}
const types=(p:Project)=>resolveFlow(p).declarations!.map(d=>d.type);
test('later expressions constrain READ, without inspecting input text',()=>{
  for(const [expr,a,b] of [
    ['X * 2','INTEGER','INTEGER'],['X / 2','INTEGER','REAL'],
    ['X MOD 2 = 0','INTEGER','BOOLEAN'],['NOT X','BOOLEAN','BOOLEAN'],
    ['X + "!"','STRING','STRING'],["X = 'A'",'CHAR','BOOLEAN'],
    ['2.5','INTEGER','REAL'],['X > 2','INTEGER','BOOLEAN'],
  ])assert.deepEqual(types(draft(expr)),[a,b],expr);
});
test('edits recompute ambiguous inputs, preserving manual choices and old snapshots',()=>{
  const p=resolveFlow(draft('NOT X'));
  assert.deepEqual(types({...p,blocks:draft('X * 2').blocks}),['INTEGER','INTEGER']);
  assert.equal(p.declarations![0].type,'BOOLEAN');
  const manual=draft('X * 2');
  manual.declarations![0]={type:'REAL'};
  assert.deepEqual(types(manual),['REAL','REAL']);
  assert.deepEqual(resolveFlow(draft('Typo + 1')).names,['X','Y']);
});
