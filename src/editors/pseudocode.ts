import {compiler, type Locale} from '../i18n/compiler.ts';
import {primitives,type Primitive} from '../core/model.ts';
import {literalType} from '../core/values.ts';
import {available,compile,decode,diagnostic,encode,identifier,parseConstant,type Declaration,type Project} from './workspace.ts';
import {parseTypedExpression} from '../language/parse-expression.ts';
import type {Block} from './structure.ts';

class SyntaxIssue extends Error {
  start:number;
  insertion:boolean;
  constructor(message:string,start:number,insertion=false){super(message);this.start=start;this.insertion=insertion;}
}

/** Parse structure here, leaving expressions and semantic checks to Studio. */
export function parseSource(text:string,locale:Locale='ar'){
  const ui=compiler[locale];
  try{
    if(text.length>500000)throw new SyntaxIssue(ui.longSource,500000);
    const invalid=text.search(/[\u202a-\u202e\u2066-\u2069]/);
    if(invalid>=0)throw new SyntaxIssue(ui.control,invalid);
    const tokens=Array.from(text.matchAll(/"[^"\r\n]*"|'[^'\r\n]*'|[A-Za-z][A-Za-z_0-9]*|:=|\S/g));
    for(const token of tokens)if(token[0].includes('\t'))throw new SyntaxIssue(ui.tab,token.index);
    let pos=0;
    const at=()=>tokens[pos]?.index??text.length;
    const peek=()=>tokens[pos]?.[0].toUpperCase()??'';
    function fail(message:string,start=at()):never{throw new SyntaxIssue(message,start);}
    function accept(word:string){
      if(peek()!==word)return false;
      pos++;return true;
    }
    function need(word:string){
      if(word===';'&&peek()!==word&&pos){
        const previous=tokens[pos-1];
        fail(ui.semicolon,previous.index+previous[0].length);
      }
      if(!accept(word))fail(ui.missing(word));
    }
    function name(){
      const value=tokens[pos]?.[0];
      if(!identifier(value))fail(ui.identifier);
      pos++;return value;
    }
    const names:string[]=[],declarations:Declaration[]=[],blocks:Block[]=[],starts:number[]=[];
    function declare(){
      const start=at(),id=name();
      if(!available(names,id))fail(ui.duplicate,start);
      if(names.length>=64)fail(ui.nameLimit,start);
      names.push(id);
    }
    function destination(){
      const start=at(),id=name();
      return names.find(n=>n.toUpperCase()===id.toUpperCase())??
        fail(ui.declare(id),start);
    }
    function expression(end:string){
      const start=at();
      let depth=0;
      while(peek()&&(peek()!==end||depth>0)){
        if([';','END','ELSE','ENDIF','ENDWHILE','ENDFOR','BEGIN','READ','WRITE'].includes(peek()))break;
        // A missing DO must not consume the next assignment or a nested loop's DO.
        if(end==='DO'&&(['IF','WHILE','FOR'].includes(peek())||
          (/^[A-Z][A-Z0-9_]*$/.test(peek())&&['←',':='].includes(tokens[pos+1]?.[0]))))break;
        if(peek()==='(')depth++;
        if(peek()===')')depth--;
        pos++;
      }
      const raw=text.slice(start,at()).trim().replace(/[\r\n\t]/g,' ');
      if(!raw)fail(ui.expression);
      if(end==='DO'&&peek()!=='DO'){
        const parsed=parseTypedExpression(raw,names);
        if(!parsed.ok)fail(diagnostic(raw,parsed,names,locale),start+parsed.start);
        throw new SyntaxIssue(ui.doKeyword,start+raw.length,true);
      }
      need(end);
      return raw;
    }
    function arrow(){
      if(peek()==='=')fail(ui.assignment);
      if(!accept(':='))need('←');
    }
    function sequence(scope='',depth=0){
      while(peek()&&!['END','ELSE','ENDIF','ENDWHILE','ENDFOR'].includes(peek())){
        if(depth>32||blocks.length>=256)fail(ui.limit);
        starts.push(at());
        const id=`b${blocks.length+1}`;
        const b:Block={id,kind:'assign',target:'',expression:'',...(scope?{scope}:{})};
        blocks.push(b);
        if(accept('READ')){
          b.kind='read';need('(');b.target=destination();need(')');need(';');
        }else if(accept('WRITE')){
          b.kind='write';need('(');b.expression=expression(')');need(';');
        }else if(accept('IF')){
          b.kind='if';b.expression=expression('THEN');
          sequence(id+':then',depth+1);
          if(accept('ELSE'))sequence(id+':else',depth+1);
          need('ENDIF');need(';');
        }else if(peek()==='FOR'||peek()==='WHILE'){
          if(accept('FOR')){
            b.kind='for';b.target=destination();arrow();
            b.expression=expression('TO');b.upper=expression('DO');
          }else{
            need('WHILE');b.kind='while';b.expression=expression('DO');
          }
          sequence(id+':body',depth+1);need(b.kind==='for'?'ENDFOR':'ENDWHILE');need(';');
        }else{
          b.target=destination();arrow();b.expression=expression(';');
        }
      }
    }
    need('ALGORITHM');
    const project:Project={name:name(),names,declarations,blocks};
    if(accept('CONST')){
      do{
        declare();need('=');
        const start=at(),literal=expression(';'),value=parseConstant(literal);
        if(!value)fail(ui.literal,start);
        declarations.push({type:literalType(value),literal});
      }while(peek()&&peek()!=='VAR'&&peek()!=='BEGIN');
    }
    if(accept('VAR')){
      do{
        do{declare();}while(accept(','));
        need(':');
        const type=peek() as Primitive;
        if(!primitives.includes(type))fail(ui.type);
        pos++;need(';');
        while(declarations.length<names.length)declarations.push({type});
      }while(peek()&&peek()!=='BEGIN');
    }
    need('BEGIN');sequence();need('END');
    if(peek())fail(ui.trailing);
    const result=compile(project,locale);
    if(!result.ok)fail(result.message,starts[result.index]??0);
    if(!decode(encode(project)))fail(ui.invalid,0);
    return {ok:true,project} as const;
  }catch(error){
    if(!(error instanceof SyntaxIssue))throw error;
    const {start,message}=error;
    const lines=text.slice(0,start).split('\n');
    return {ok:false,start,message,insertion:error.insertion,line:lines.length,column:lines.at(-1)!.length+1} as const;
  }
}
