import {primitives,type Expression,type Primitive} from '../core/model.ts';
import {compatible,infer,literalType,Problem} from '../core/values.ts';
import {parseTypedExpression} from '../language/parse-expression.ts';
import type {Project} from './workspace.ts';

type Domain=Set<Primitive>;
const all=()=>new Set(primitives);
const fixed=(t:Primitive)=>new Set([t]);
const operand=(name:string):Expression=>({kind:'name',name});
// Operator signatures are independent of the project. Reuse them during typing.
const signatures=new Map<string,Primitive[][]>();
function signature(e:Extract<Expression,{kind:'binary'|'unary'}>,same:boolean){
  const power=e.kind==='binary'&&e.op==='^'&&e.right.kind==='integer'&&e.right.value>=0;
  const key=`${e.kind}:${e.op}:${power}:${same}`;
  const cached=signatures.get(key);
  if(cached)return cached;
  const probe:Expression=e.kind==='unary'?{...e,operand:operand('A')}:
    {...e,left:operand('A'),right:power?e.right:operand('B')};
  const rows:Primitive[][]=[];
  for(const a of primitives)for(const b of primitives){
    if((same&&a!==b)||(e.kind==='unary'&&b!=='INTEGER'))continue;
    try{rows.push([a,b,infer(probe,new Map([['A',a],['B',b]]))]);}
    catch(err){if(!(err instanceof Problem))throw err;}
  }
  signatures.set(key,rows);
  return rows;
}

/** Narrow possible types in both directions, including uses after READ.
 * Leave incompatible expressions for the normal compiler's block diagnostics. */
export function resolveFlow(p:Project):Project{
  const list=p.declarations;
  if(!list?.some(d=>d.auto))return p;
  const names=new Map(p.names.map((n,i)=>[n.toUpperCase(),list[i].auto?all():fixed(list[i].type)]));
  const rules:(()=>boolean)[]=[];
  function constrain(domains:Domain[],rows:Primitive[][]){
    rules.push(()=>{
      const possible=rows.filter(row=>row.every((t,i)=>domains[i].has(t)));
      if(!possible.length)return false;
      let changed=false;
      domains.forEach((domain,i)=>{
        for(const t of domain)if(!possible.some(row=>row[i]===t)){
          domain.delete(t);changed=true;
        }
      });
      return changed;
    });
  }
  function visit(e:Expression):Domain{
    if(e.kind==='name')return names.get(e.name.toUpperCase())!;
    if(e.kind!=='binary'&&e.kind!=='unary')return fixed(literalType(e));
    const left=visit(e.kind==='binary'?e.left:e.operand);
    const right=e.kind==='binary'?visit(e.right):fixed('INTEGER');
    const result=all();
    constrain([left,right,result],signature(e,left===right));
    return result;
  }
  for(const block of p.blocks){
    if(block.kind==='read')continue;
    if(block.kind==='for'){
      const counter=names.get(block.target.toUpperCase());
      if(counter)constrain([counter],[['INTEGER']]);
      const bound=parseTypedExpression(block.upper??'',p.names);
      if(bound.ok)constrain([visit(bound.expression)],[['INTEGER']]);
    }
    const parsed=parseTypedExpression(block.expression,p.names);
    if(!parsed.ok)continue;
    const source=visit(parsed.expression);
    if(block.kind==='if'||block.kind==='while')constrain([source],[['BOOLEAN']]);
    if(block.kind==='for')constrain([source],[['INTEGER']]);
    const dest=names.get(block.target.toUpperCase());
    if(block.kind==='assign'&&dest){
      const rows:Primitive[][]=[];
      for(const a of dest)for(const b of source)if(compatible(a,b))rows.push([a,b]);
      constrain([dest,source],rows);
    }
  }
  function propagate(){
    let changed:boolean;
    do{changed=false;for(const rule of rules)if(rule())changed=true;}while(changed);
  }
  propagate();
  for(const domain of names.values())if(domain.size>1){
    const first=domain.values().next().value!;
    domain.clear();domain.add(first);propagate();
  }
  return {...p,declarations:list.map((d,i)=>d.auto?
    {...d,type:names.get(p.names[i].toUpperCase())!.values().next().value!}:d)};
}
