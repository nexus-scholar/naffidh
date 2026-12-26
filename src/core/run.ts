import type { Program, Run, Value } from './model.ts';
import { createMachine } from './machine.ts';
export { validName } from './machine.ts';

/** Batch adapter for exercises and existing callers. */
export function run(program:Program,inputs:readonly Value[]):Run {
  const state=createMachine(program).runUntilPause(inputs);
  const {status,steps}=state;
  if(status==='done')return {status,steps};
  if(status==='ready')throw new Error('Machine stopped before a pause');
  return {status,steps,code:state.code,nodeId:state.nodeId};
}
