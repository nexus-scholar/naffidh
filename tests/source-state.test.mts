import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sourceDraft,sourceListing,highlightedLineCount} from '../src/editors/source-state.ts';
import {compile,type Project} from '../src/editors/workspace.ts';

const project:Project={name:'Choose',names:[],blocks:[
  {id:'b8',kind:'if',target:'',expression:'TRUE'},
  {id:'b2',kind:'write',target:'',expression:'"END"',scope:'b8:then'},
  {id:'b6',kind:'write',target:'',expression:'"END"',scope:'b8:else'},
]};
const result=compile(project);
assert(result.ok);
const listing=sourceListing(result.program);

test('printed lines distinguish identical nested instructions, delimiters and terminals',()=>{
  assert.deepEqual(listing.lines.filter(l=>l.id).map(l=>l.id),['b8','b2','b6']);
  assert.deepEqual(listing.lines.filter(l=>l.terminal).map(l=>[l.line,l.terminal]),
    [['BEGIN','START'],['END','END']]);
  assert.equal(listing.lines.map(l=>l.line).join('\n'),listing.text);
});

test('an invalid or restored source draft keeps the last valid preview and the original IDs',()=>{
  const original=listing.text;
  const edited=sourceDraft(project,original,original.replace('TRUE','FALSE'),project,'en');
  assert.equal(edited.issue,undefined);
  assert.equal(edited.preview.blocks[0].expression,'FALSE');
  const bad=edited.text.replace('FALSE','Unknown');
  for(const locale of ['ar','en'] as const){
    const draft=sourceDraft(project,original,bad,edited.preview,locale);
    assert.equal(draft.preview,edited.preview);
    assert.equal(draft.text,bad);
    assert.equal(draft.issue?.line,3);
    assert.equal(draft.issue?.start,bad.indexOf('IF'));
    const reverted=sourceDraft(project,original,original,draft.preview,locale);
    assert.equal(reverted.preview,project);
    assert.equal(reverted.issue,undefined);
    assert.equal(project.blocks[0].expression,'TRUE');
  }
});

test('the paint overlay includes trailing blank lines and bounds its work on large drafts',()=>{
  assert.equal(highlightedLineCount(''),1);
  assert.equal(highlightedLineCount('BEGIN\n\n'),3);
  assert.equal(highlightedLineCount('\n'.repeat(2999)),3000);
  assert.equal(highlightedLineCount('\n'.repeat(3000)),0);
  assert.equal(highlightedLineCount('X'.repeat(100000)),1);
  assert.equal(highlightedLineCount('X'.repeat(100001)),0);
});
