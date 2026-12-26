import type {Primitive} from '../core/model.ts';
import {parseInput} from '../core/values.ts';

export const examples:Record<Primitive,string>={
  INTEGER:'12',REAL:'3.14',BOOLEAN:'TRUE',CHAR:'A',STRING:'Hello',
};

/** The value field accepts raw data. Quotes belong in the generated source. */
export function constantText(type:Primitive,raw:string){
  const value=parseInput(type,raw);
  if(value===null)return null;
  if(type==='STRING'||type==='CHAR'){
    const quote=type==='STRING'?'"':"'";
    return raw.includes(quote)?null:`${quote}${raw}${quote}`;
  }
  if(type==='REAL'){
    const text=raw.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[٫,]/g,'.');
    return text.includes('.')?text:`${text}.0`;
  }
  return String(value).toUpperCase();
}
