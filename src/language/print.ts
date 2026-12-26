import type { BinaryOperator, Expression, Literal, Program, Statement } from '../core/model.ts';
import { invalidNodeId,statements } from '../core/identity.ts';

export interface SourceRange {
  start: number;
  end: number;
}

export interface PrintedProgram {
  text: string;
  ranges: ReadonlyMap<string, SourceRange>;
}

const priorities: Record<BinaryOperator, number> = {
  OR: 1, AND: 2,
  '=': 3, '<>': 3, '<': 3, '>': 3, '<=': 3, '>=': 3,
  '+': 4, '-': 4,
  '*': 5, '/': 5, DIV: 5, MOD: 5,
  '^': 7,
};
const unaryPriority = 6;

function expandExponential(text: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(text);
  if (!match) return text;
  const [, sign, whole, fraction = '', exponentText] = match;
  const digits = whole + fraction;
  const point = whole.length + Number(exponentText);
  if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits}`;
  if (point >= digits.length) return `${sign}${digits}${'0'.repeat(point - digits.length)}`;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

function realText(value: number): string {
  const normalized = value === 0 ? 0 : value;
  const raw = String(normalized);
  if (!Number.isInteger(normalized)) return expandExponential(raw);
  return `${expandExponential(raw)}.0`;
}

export function literalText(literal: Literal): string {
  switch (literal.kind) {
    case 'integer':
      return String(literal.value === 0 ? 0 : literal.value);
    case 'real':
      return realText(literal.value);
    case 'boolean':
      return literal.value ? 'TRUE' : 'FALSE';
    case 'char':
      return `'${literal.value}'`;
    case 'string':
      return `"${literal.value}"`;
  }
}

function priority(expression: Expression): number {
  if (expression.kind === 'binary') return priorities[expression.op];
  if (expression.kind === 'unary') return unaryPriority;
  return Infinity;
}

function needsParentheses(expression: Expression, parent: Expression | undefined, side: 'left' | 'right' | undefined): boolean {
  if (!parent) return false;
  const childPriority = priority(expression);
  if (parent.kind === 'unary') {
    if (childPriority < unaryPriority) return true;
    if ((parent.op === '+' || parent.op === '-')
      && (expression.kind === 'integer' || expression.kind === 'real')) return true;
    return false;
  }
  if (parent.kind !== 'binary') return false;
  const parentPriority = priorities[parent.op];
  if (parent.op === '^') {
    if (side === 'left') {
      if ((expression.kind === 'integer' || expression.kind === 'real') && expression.value < 0) return true;
      if (childPriority <= parentPriority) return true;
      return false;
    }
    if (childPriority < parentPriority) return expression.kind !== 'unary';
    return false;
  }
  if (childPriority < parentPriority) return true;
  if (childPriority > parentPriority) return false;
  if (expression.kind !== 'binary') return false;
  if (parent.op === '=' || parent.op === '<>' || parent.op === '<' || parent.op === '>'
    || parent.op === '<=' || parent.op === '>=') return true;
  return side === 'right';
}

export function expressionText(expression: Expression, parent?: Expression, side?: 'left' | 'right'): string {
  let text: string;
  switch (expression.kind) {
    case 'integer':
    case 'real':
    case 'boolean':
    case 'char':
    case 'string':
      text = literalText(expression);
      break;
    case 'name':
      text = expression.name;
      break;
    case 'unary': {
      const operand = expressionText(expression.operand, expression, 'right');
      text = expression.op === 'NOT' ? `NOT ${operand}` : `${expression.op}${operand}`;
      break;
    }
    case 'binary':
      text = `${expressionText(expression.left, expression, 'left')} ${expression.op} ${expressionText(expression.right, expression, 'right')}`;
      break;
  }
  return needsParentheses(expression, parent, side) ? `(${text})` : text;
}

export function instruction(statement: Statement): string {
  switch (statement.kind) {
    case 'if':return `IF ${expressionText(statement.condition)} THEN`;
    case 'while':return `WHILE ${expressionText(statement.condition)} DO`;
    case 'for':return `FOR ${statement.counter} ← ${expressionText(statement.lower)} TO ${expressionText(statement.upper)} DO`;
    case 'read':
      return `READ(${statement.target})`;
    case 'assign':
      return `${statement.target} ← ${expressionText(statement.expression)}`;
    case 'write':
      return `WRITE(${expressionText(statement.expression)})`;
  }
}

export function print(program: Program): PrintedProgram {
  const invalid = invalidNodeId(statements(program.body));
  if (invalid !== undefined) throw new Error(`INVALID_ID: ${invalid}`);
  const lines = [`ALGORITHM ${program.name}`];
  if (program.constants?.length) {
    lines.push('CONST');
    for (const { name, literal } of program.constants) lines.push(`  ${name} = ${literalText(literal)};`);
  }
  if (program.variables.length) lines.push('VAR');
  for (let index = 0; index < program.variables.length;) {
    const type = program.variables[index].type;
    const names = [program.variables[index].name];
    index++;
    while (index < program.variables.length && program.variables[index].type === type) {
      names.push(program.variables[index].name);
      index++;
    }
    lines.push(`  ${names.join(', ')}: ${type};`);
  }
  lines.push('BEGIN');

  const ranges = new Map<string, SourceRange>();
  let offset = lines.join('\n').length;
  function emit(body:readonly Statement[],indent:string){
    function line(text:string,id?:string){
      const start=offset+1+indent.length;
      lines.push(indent+text);offset=start+text.length;
      if(id)ranges.set(id,{start,end:offset});
    }
    for(const s of body){
      line(instruction(s)+(s.kind==='if'||'body' in s?'':';'),s.id);
      if('body' in s){
        emit(s.body,indent+'  ');
        line(s.kind==='for'?'ENDFOR;':'ENDWHILE;');
      }
      if(s.kind==='if'){
        emit(s.thenBody,indent+'  ');
        if(s.elseBody){line('ELSE');emit(s.elseBody,indent+'  ');}
        line('ENDIF;');
      }
    }
  }
  emit(program.body,'  ');
  lines.push('END');
  return { text: lines.join('\n'), ranges };
}
