import {tokens} from './code-tokens.ts';

const words=`ALGORITHM CONST VAR BEGIN END READ WRITE IF THEN ELSE ENDIF
  WHILE DO ENDWHILE FOR TO ENDFOR INTEGER REAL BOOLEAN CHAR STRING
  TRUE FALSE AND OR NOT DIV MOD`.split(/\s+/);

function currentLine(text:string,caret:number){
  return text.slice(text.lastIndexOf('\n',caret-1)+1,caret);
}

export function indentation(text:string,caret:number){
  const line=currentLine(text,caret);
  const prefix=line.match(/^[ \t]*/)![0];
  const last=tokens(line,-1).at(-1);
  return last?.kind==='keyword'&&/^(BEGIN|THEN|ELSE|DO|VAR|CONST)$/i.test(line.slice(last.start,last.end))
    ? prefix+'  ':prefix;
}

export function completion(text:string,caret:number){
  const none={start:caret,words:[] as string[]};
  if(caret<=0||/[A-Za-z0-9_]/.test(text[caret]??''))return none;
  const line=currentLine(text,caret);
  const last=tokens(line,-1).at(-1);
  if(!last||last.kind!=='name'||last.end!==line.length)return none;
  const prefix=line.slice(last.start).toUpperCase();
  if(last.start&&/[A-Za-z0-9_]/.test(line[last.start-1]))return none;
  return {start:caret-prefix.length,words:words.filter(w=>w.startsWith(prefix)&&w!==prefix).slice(0,5)};
}
