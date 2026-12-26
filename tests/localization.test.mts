import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,encode,fromProgram,parseSource} from '../src/engine.ts';
import {double} from '../src/algorithms/double.ts';

test('English diagnostics are opt-in and do not change project data or compilation',()=>{
  const project=fromProgram(double);
  const original=encode(project);
  assert.deepEqual(compile(project,'en'),compile(project));
  assert.equal(encode(project),original);
  project.blocks[1].expression='Missing + 1';
  const english=compile(project,'en'),arabic=compile(project);
  assert(!english.ok&&!arabic.ok);
  assert.equal(english.index,arabic.index);
  assert.match(english.message,/Missing.*not declared/);
  assert.match(arabic.message,/\p{Script=Arabic}/u);
});

test('pseudocode keeps its syntax and error positions across locales',()=>{
  const valid='ALGORITHM Demo BEGIN WRITE("مرحبا"); END';
  assert.deepEqual(parseSource(valid,'en'),parseSource(valid));
  for(const invalid of [valid.replace(';',''),valid.replace('"مرحبا"','Missing')]){
    const english=parseSource(invalid,'en'),arabic=parseSource(invalid);
    assert(!english.ok&&!arabic.ok);
    assert.equal(english.start,arabic.start);
    assert.match(arabic.message,/\p{Script=Arabic}/u);
    assert.doesNotMatch(english.message,/\p{Script=Arabic}/u);
  }
});
