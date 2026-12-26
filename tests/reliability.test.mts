import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseSource} from '../src/editors/pseudocode.ts';
import {parseIntegerInput} from '../src/core/integer-input.ts';
import {createMachine} from '../src/core/machine.ts';
import {compile,decode,encode} from '../src/editors/workspace.ts';
import {frame} from '../src/playback/frame.ts';

function program(body:string){
  const parsed=parseSource(`ALGORITHM Demo VAR I, X: INTEGER; BEGIN ${body} END`);
  assert(parsed.ok,JSON.stringify(parsed));
  const result=compile(parsed.project);assert(result.ok);
  return result.program;
}

test('FOR safety boundary: complete 999 and 1000 events, block the next READ without losing history',()=>{
  const loop='FOR I := 1 TO 332 DO WRITE(I); ENDFOR;';
  for(const extra of [1,2,3]){
    const p=program(loop+'WRITE(0);'.repeat(Math.min(extra,2))+(extra===3?'READ(X);':''));
    const m=createMachine(p),state=m.runUntilPause([7]);
    assert.equal(state.status,extra===3?'limited':'done');
    assert.equal(state.steps.length,Math.min(998+extra,1000));
    assert.equal(state.memory.X,null);
    if(state.status==='limited')assert.equal(state.code,'STEP_LIMIT');
    assert.deepEqual(m.step(),state);
  }
});

test('FOR outputs and arbitrary rewind prefixes remain exact even when the final test cannot run',()=>{
  for(const n of [0,1,50,332,333,1000]){
    const p=program(`FOR I := 1 TO ${n} DO WRITE(I); ENDFOR;`);
    const state=createMachine(p).runUntilPause();
    assert.equal(state.status,n<=332?'done':'limited');
    assert.equal(state.steps.length,Math.min(1000,3*n+2));
    assert.equal(state.memory.I,Math.min(n,333)+1);
    for(const k of [1000,0,76,1,999,4,2,3,1000]){
      const end=Math.min(k,state.steps.length);
      const snapshot=frame(p,state,k);
      assert.equal(snapshot.memory.I,end?1+Math.floor((end-1)/3):null);
      assert.deepEqual(snapshot.output,Array.from({length:Math.floor(end/3)},(_,i)=>i+1));
    }
  }
});

test('nested READ, skipped faults and long Arabic output survive repeated restore and replay',()=>{
  const label='ب'.repeat(240);
  const parsed=parseSource(`ALGORITHM Mixed CONST Label = "${label}"; VAR I,X: INTEGER;
    BEGIN FOR I := 1 TO 80 DO READ(X);
      IF X > 0 THEN WHILE X > 0 DO WRITE(Label); X := X - 1; ENDWHILE;
      ELSE IF FALSE THEN WRITE(1 / 0); ELSE WRITE(X); ENDIF; ENDIF;
    ENDFOR; END`);
  assert(parsed.ok);
  let project=parsed.project;
  const inputs=Array.from({length:80},(_,i)=>i%2?2:0);
  const expected=inputs.flatMap(x=>x?[label,label]:[0] as (number|string)[]);
  for(let pass=0;pass<3;pass++){
    const loaded=decode(encode(project));assert(loaded);assert.deepEqual(loaded,parsed.project);
    project=loaded;
    const result=compile(project);assert(result.ok);
    const p=result.program,m=createMachine(p);
    for(let i=0;i<inputs.length;i++){
      const waiting=m.runUntilPause();assert.equal(waiting.status,'waiting');
      const before=frame(p,waiting,waiting.steps.length);
      assert.deepEqual(before.output,expected.slice(0,Math.floor(i/2)*3+i%2));
      assert.deepEqual(frame(p,waiting,0).output,[]);
      m.provideInput(inputs[i]);
    }
    const done=m.runUntilPause();assert.equal(done.status,'done');
    assert.deepEqual(frame(p,done,1000).output,expected);
    assert.deepEqual(done.steps,createMachine(p).runUntilPause(inputs).steps);
  }
});

test('INTEGER accepts both safe boundaries and rejects adjacent and malformed values',()=>{
  for(const sign of ['+','-']){
    assert.equal(parseIntegerInput(` ${sign}9007199254740991 `),Number(sign+'9007199254740991'));
    for(const suffix of ['2','3'])assert.equal(parseIntegerInput(sign+'900719925474099'+suffix),null);
  }
  for(const raw of ['','abc','2.5','3,5','--1','1e2','١٫٥','9'.repeat(400)])assert.equal(parseIntegerInput(raw),null);
  assert.equal(parseIntegerInput('-٠'),0);
  assert.equal(parseIntegerInput('٩٠٠٧١٩٩٢٥٤٧٤٠٩٩١'),Number.MAX_SAFE_INTEGER);
});

test('missing DO locates the insertion point after the header, including nested and multiline headers',()=>{
  for(const [header,end] of [['FOR I := 1 TO 50','ENDFOR'],['WHILE I < 3','ENDWHILE'],
    ['FOR I ← 1 TO (2 +\n    3)','ENDFOR'],['WHILE "DO" = "DO"','ENDWHILE']]){
    for(const body of ['WRITE(I);','X := 1;','IF TRUE THEN WRITE(1); ENDIF;','WHILE FALSE DO ENDWHILE;','']){
      const prefix=`ALGORITHM Demo\nVAR I, X: INTEGER;\nBEGIN\nIF TRUE THEN\n  ${header}`;
      const suffix=`   \n    ${body}\n  ${end};\nENDIF;\nEND`;
      const result=parseSource(prefix+suffix);
      assert(!result.ok);assert.equal(result.start,prefix.length,header+' '+body);
      assert.equal(result.line,prefix.split('\n').length);
      assert.equal(result.column,prefix.split('\n').at(-1)!.length+1);
      assert.match(result.message,/DO/);
      assert(parseSource(prefix+' DO'+suffix).ok);
    }
  }
  const malformed=parseSource('ALGORITHM Demo VAR I: INTEGER; BEGIN FOR I := 1 TO 2 +\n WRITE(I); ENDFOR; END');
  assert(!malformed.ok);assert.doesNotMatch(malformed.message,/DO/);
});
