import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSource} from '../src/editors/pseudocode.ts';
import {compile} from '../src/editors/workspace.ts';
import {print} from '../src/language/print.ts';
import {run} from '../src/core/run.ts';

test('beginner hints locate a missing semicolon and explain assignment',()=>{
  const missing=parseSource('ALGORITHM Demo\nBEGIN\n  WRITE(3)\nEND');
  assert(!missing.ok);assert.equal(missing.line,3);assert.equal(missing.column,11);
  const assignment=parseSource('ALGORITHM Demo VAR X: INTEGER; BEGIN X = 5; END');
  assert(!assignment.ok);assert.match(assignment.message,/:=/);
});

test('source round trip with nested structures, quoted delimiters and explicit types',()=>{
  let text=`algorithm Demo
    CONST Msg = "END; DO )"; K = -2;
    VAR I, X: INTEGER; C: CHAR; R: REAL; B: BOOLEAN; S: STRING;
    BEGIN
      read(x);
      FOR I := 1 TO (1 + 1) DO
        WHILE X > 0 DO
          IF X = 1 THEN WRITE(Msg); ELSE WRITE((X * K)); ENDIF;
          x := X - 1;
        ENDWHILE;
      ENDFOR;
    END`;
  for(let i=0;i<2;i++){
    const parsed=parseSource(text);assert(parsed.ok,JSON.stringify(parsed));
    const result=compile(parsed.project);assert(result.ok);
    assert.deepEqual(run(result.program,[2]).steps.filter(s=>s.kind==='write').map(s=>s.output),[-4,'END; DO )']);
    text=print(result.program).text;
  }
});
test('invalid source is rejected with locations',()=>{
  for(const body of ['READ(Y);','X = 2;','X := 2.5;','WRITE(Z);','WRITE(2)','IF X THEN ENDIF;',
    'FOR X := 1 TO 3 DO READ(X); ENDFOR;','WHILE TRUE DO ENDIF;', 'WRITE("a);',
    'IF TRUE THEN '.repeat(33)+'WRITE(1);'+'ENDIF;'.repeat(33),'WRITE(1);'.repeat(257)]){
    const parsed=parseSource(`ALGORITHM Demo\nVAR X: INTEGER;\nBEGIN\n${body}\nEND`);
    assert(!parsed.ok,body);assert(parsed.line>=4);
  }
  for(const part of ['VAR X,x: INTEGER;', 'VAR', 'CONST X = 2+3;', 'VAR X: INT;'])
    assert(!parseSource(`ALGORITHM Demo ${part} BEGIN END`).ok);
  assert(!parseSource('ALGORITHM Demo BEGIN END extra').ok);
});
