import type {Program} from '../core/model.ts';
import type {Locale} from '../i18n/compiler.ts';
import {print} from '../language/print.ts';
import {parseSource} from './pseudocode.ts';
import type {Project} from './workspace.ts';

/** Use the printer's exact offsets. Equal instructions on different lines
 * must still select their own diagram blocks, including in nested arms. */
export function sourceListing(program:Program){
  const {text,ranges}=print(program);
  const starts=new Map(Array.from(ranges,([id,range])=>[range.start,id]));
  let offset=0;
  const lines=text.split('\n').map(line=>{
    const id=starts.get(offset+line.search(/\S/));
    const terminal=line==='BEGIN'?'START' as const:line==='END'?'END' as const:undefined;
    offset+=line.length+1;
    return {line,id,terminal};
  });
  return {text,lines};
}
export type SourceListing=ReturnType<typeof sourceListing>;

export type SourceIssue=Extract<ReturnType<typeof parseSource>,{ok:false}>;
export type SourceDraft=Readonly<{
  original:string;text:string;preview:Project;issue?:SourceIssue;
}>;

/** The preview can be older than the text, including on recovery. Returning
 * to the original text preserves IDs and any inferred declarations. */
export function sourceDraft(project:Project,original:string,text:string,lastValid:Project,locale:Locale):SourceDraft{
  const parsed=parseSource(text,locale);
  if(!parsed.ok)return {original,text,preview:lastValid,issue:parsed};
  return {original,text,preview:text===original?project:parsed.project};
}

/** Zero selects the plain textarea fallback for unusually large pastes. */
export function highlightedLineCount(text:string){
  if(text.length>100000)return 0;
  const lines=text.split('\n').length;
  return lines>3000?0:lines;
}
