import {test} from 'node:test';
import assert from 'node:assert/strict';
import {completion,indentation} from '../src/editors/code-assist.ts';

test('indent from the last structural keyword on the current line',()=>{
  for(const line of ['BEGIN','var','CONST','IF X THEN','else','WHILE TRUE DO','FOR I := 1 TO 2 DO  ']){
    const text='ALGORITHM A\n  '+line;
    assert.equal(indentation(text,text.length),'    ');
  }
  for(const line of ['  WRITE("BEGIN");','  "THEN','  TODO','  ENDIF;','  '])
    assert.equal(indentation(line,line.length),'  ');
});

test('suggestions replace only the current prefix and respect quotes',()=>{
  assert.deepEqual(completion('BEGIN\n  wri',11),{start:8,words:['WRITE']});
  assert.deepEqual(completion('X: INTE;',7),{start:3,words:['INTEGER']});
  for(const line of ['WRITE','"WRI',"'WRI",'X_WRI','2WRI','  ',''])
    assert.deepEqual(completion(line,line.length).words,[]);
  assert.deepEqual(completion('WRITE',3).words,[]);
  assert.deepEqual(completion('ENDW',4).words,['ENDWHILE']);
});
