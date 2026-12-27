// The docs and the starter download use the very same files.
export const presets=[
  {name:'Double',inputs:[7],source:`ALGORITHM Double
VAR X, Y: INTEGER;
BEGIN
  READ(X);
  Y ← X * 2;
  WRITE(Y);
END`},
  {name:'Maximum',inputs:[3,9],source:`ALGORITHM Maximum
VAR A, B: INTEGER;
BEGIN
  READ(A);
  READ(B);
  IF A > B THEN
    WRITE(A);
  ELSE
    WRITE(B);
  ENDIF;
END`},
  {name:'Countdown',inputs:[4],source:`ALGORITHM Countdown
VAR N: INTEGER;
BEGIN
  READ(N);
  WHILE N > 0 DO
    WRITE(N);
    N ← N - 1;
  ENDWHILE;
END`},
];

export const examples={
  'demo.mjs':`import { parseSource, compile, run, frame } from './engine.js';

const source = \`${presets[0].source}\`;
const parsed = parseSource(source, 'en');
if (!parsed.ok) throw Error(\`Line \${parsed.line}: \${parsed.message}\`);

const result = compile(parsed.project, 'en');
if (!result.ok) throw Error(result.message);
const trace = run(result.program, [7]);
if (trace.status !== 'done') throw Error(trace.code);

const last = frame(result.program, trace, trace.steps.length);
console.log(last.output); // [14]`,

  'grade.mjs':`import { parseSource, compile, run, frame } from './engine.js';

function grade(source) {
  const parsed = parseSource(source, 'en');
  if (!parsed.ok) return { error: parsed.message, line: parsed.line };
  const result = compile(parsed.project, 'en');
  if (!result.ok) return { error: result.message };

  return [7, 0, -3].map(input => {
    const trace = run(result.program, [input]);
    if (trace.status !== 'done') return { input, pass: false, error: trace.code };
    const { output } = frame(result.program, trace, trace.steps.length);
    const expected = input * 2;
    const pass = output.length === 1 && output[0] === expected;
    return { input, expected, output, pass };
  });
}

// Replace this text with the learner's submission.
const attempt = 'ALGORITHM TryIt VAR X: INTEGER; BEGIN READ(X); WRITE(14); END';
console.table(grade(attempt));`,

  'tutor.mjs':`import { parseSource, compile, createMachine, frame } from './engine.js';

const text = 'ALGORITHM Sum VAR A, B: INTEGER; BEGIN READ(A); READ(B); WRITE(A+B); END';
const parsed = parseSource(text, 'en');
if (!parsed.ok) throw Error(parsed.message);
const result = compile(parsed.project, 'en');
if (!result.ok) throw Error(result.message);
const machine = createMachine(result.program);

function submit(raw) {
  const prompt = machine.getState();
  if (prompt.status !== 'waiting') throw Error('No pending READ');
  if (prompt.type !== 'INTEGER' || !/^[+-]?[0-9]+$/.test(raw.trim())
      || !Number.isSafeInteger(Number(raw))) return 'Try an integer';
  machine.provideInput(Number(raw));
  const state = machine.runUntilPause();
  if (state.status === 'waiting') return 'Enter ' + state.target;
  if (state.status === 'done') {
    return frame(result.program, state, state.steps.length).output;
  }
  return state.code;
}

console.log(submit('3')); // Enter B
console.log(submit('six')); // Try an integer
console.log(submit('6')); // [9]`,

  'replay.mjs':`import { parseSource, compile, run, frame, print } from './engine.js';

const parsed = parseSource(\`${presets[2].source}\`, 'en');
if (!parsed.ok) throw Error(parsed.message);
const result = compile(parsed.project, 'en');
if (!result.ok) throw Error(result.message);
const { program } = result;
const trace = run(program, [4]);
if (trace.status !== 'done') throw Error(trace.code);
const { text, ranges } = print(program);

function at(cursor) {
  const view = frame(program, trace, cursor);
  const range = ranges.get(view.activeId);
  const instruction = range ? text.slice(range.start, range.end).trim() : 'START';
  return { instruction, n: view.memory.N, output: view.output };
}

console.log(at(3)); // WRITE(N);  N = 4, output [4]
console.log(at(2)); // WHILE test, N = 4, output []`,

  'project.mjs':`import { stat, readFile } from 'node:fs/promises';
import { decode, resolveFlow, compile, print, encode } from './engine.js';

const file = new URL('./Double.flow', import.meta.url);
if ((await stat(file)).size > 500000) throw Error('File too large');
const project = decode(await readFile(file, 'utf8'));
if (!project) throw Error('Unsupported or invalid project');
const result = compile(resolveFlow(project), 'en');
if (!result.ok) throw Error(result.message);
console.log(print(result.program).text);
console.log(encode(project)); // JSON for a .flow download`,

  'index.html':`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Double a number</title>
<form>
  <label>Number <input type="number" required step="1" value="7"></label>
  <button>Double it</button>
  <output></output>
</form>
<script type="module">
  import { parseSource, compile, run, frame } from './engine.js';
  const parsed = parseSource('ALGORITHM D VAR X: INTEGER; BEGIN READ(X); WRITE(X*2); END', 'en');
  if (!parsed.ok) throw Error(parsed.message);
  const result = compile(parsed.project, 'en');
  if (!result.ok) throw Error(result.message);

  document.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const x = document.querySelector('input').valueAsNumber;
    const trace = run(result.program, [x]);
    document.querySelector('output').value = trace.status === 'done'
      ? frame(result.program, trace, trace.steps.length).output.join(', ')
      : trace.code;
  };
</script>
</html>`,
};
