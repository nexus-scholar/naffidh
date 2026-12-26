import type { BinaryOperator, Expression } from '../core/model.ts';

type Code = 'EXPECTED_VALUE' | 'EXPECTED_CLOSE' | 'UNKNOWN_NAME' | 'UNEXPECTED_TOKEN' | 'LIMIT' | 'INVALID_INTEGER';
type Result = { ok: true; expression: Expression } | { ok: false; code: Code; start: number; end: number };
type Token = { text: string; start: number; end: number };
type Node = { expression: Expression; depth: number };

/** Parse one complete assignment expression. Ranges are half-open UTF-16 offsets. */
export function parseExpression(text: string, names: readonly string[]): Result {
  if (text.length > 256) return { ok: false, code: 'LIMIT', start: 256, end: text.length };
  const allowed = new Set(names.map(name => name.toUpperCase()));
  let position = 0;
  let failure: Extract<Result, { ok: false }> | undefined;

  function token(): Token {
    while (position < text.length && /\s/.test(text[position])) position++;
    const start = position;
    if (/[A-Za-z_]/.test(text[position] ?? '')) {
      position++;
      while (/[A-Za-z0-9_]/.test(text[position] ?? '')) position++;
    } else if (/[0-9]/.test(text[position] ?? '')) {
      position++;
      while (/[0-9]/.test(text[position] ?? '')) position++;
    } else if (position < text.length) {
      position++;
    }
    return { text: text.slice(start, position), start, end: position };
  }

  let current = token();
  function advance(): Token {
    const previous = current;
    current = token();
    return previous;
  }
  function fail(code: Code, at: Token = current): undefined {
    failure = { ok: false, code, start: at.start, end: at.end };
    return undefined;
  }
  function value(nesting: number): Node | undefined {
    if (current.text === '(') {
      const open = advance();
      if (nesting >= 32) return fail('LIMIT', open);
      const inner = sum(nesting + 1);
      if (!inner) return undefined;
      if (!consumeClose()) return fail('EXPECTED_CLOSE');
      return inner;
    }
    // The model can contain signed integer constants. Keep their printed form
    // editable without enabling general unary operators on names or groups.
    const sign = current.text === '-' || current.text === '+' ? advance() : undefined;
    if (/^[0-9]+$/.test(current.text)) {
      const literal = advance();
      const number = Number((sign?.text ?? '') + literal.text);
      if (!Number.isSafeInteger(number)) return fail('INVALID_INTEGER', literal);
      return { expression: { kind: 'integer', value: number === 0 ? 0 : number }, depth: 1 };
    }
    if (sign) return fail('EXPECTED_VALUE', sign);
    if (/^[A-Za-z][A-Za-z0-9_]*$/.test(current.text)) {
      const identifier = advance();
      const name = identifier.text.toUpperCase();
      if (!allowed.has(name)) return fail('UNKNOWN_NAME', identifier);
      return { expression: { kind: 'name', name }, depth: 1 };
    }
    return fail('EXPECTED_VALUE');
  }
  function consumeClose() {
    if (current.text !== ')') return false;
    advance();
    return true;
  }
  function combine(left: Node, op: Token, operator: BinaryOperator, right: Node): Node | undefined {
    const depth = Math.max(left.depth, right.depth) + 1;
    if (depth > 32) return fail('LIMIT', op);
    return { expression: { kind: 'binary', op: operator, left: left.expression, right: right.expression }, depth };
  }
  function product(nesting: number): Node | undefined {
    let left = value(nesting);
    while (left && current.text === '*') {
      const op = advance();
      const right = value(nesting);
      if (!right) return undefined;
      left = combine(left, op, '*', right);
    }
    return left;
  }
  function sum(nesting: number): Node | undefined {
    let left = product(nesting);
    while (left && (current.text === '+' || current.text === '-')) {
      const operator = current.text;
      const op = advance();
      const right = product(nesting);
      if (!right) return undefined;
      left = combine(left, op, operator, right);
    }
    return left;
  }
  const parsed = sum(0);
  if (!parsed) return failure!;
  if (current.text !== '') return { ok: false, code: 'UNEXPECTED_TOKEN', start: current.start, end: current.end };
  return { ok: true, expression: parsed.expression };
}

type TypedToken = { text: string; start: number; end: number };
type TypedNode = { expression: Expression; depth: number; direct: boolean };
const notText = /[\u0000-\u001f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u;
const typedReserved = new Set(`ALGORITHM CONST VAR INTEGER REAL BOOLEAN CHAR STRING BEGIN END
READ WRITE IF THEN ELSE ENDIF WHILE DO ENDWHILE FOR TO ENDFOR TRUE FALSE AND OR NOT DIV MOD`.split(/\s+/));
const comparisonOps = new Set(['=', '<>', '<', '<=', '>', '>=']);

/** Parse a typed expression in the full provisional language. Ranges are UTF-16 offsets. */
export function parseTypedExpression(text: string, names: readonly string[]): Result {
  if (text.length > 256) return { ok: false, code: 'LIMIT', start: 256, end: text.length };
  // Accept the notation used on paper. Keep offsets stable and quoted text verbatim.
  text=text.replace(/"[^"]*"?|'[^']*'?|[a-zA-Z_][a-zA-Z_0-9٠-٩]*|[٠-٩×÷−٫,]/gu,(token,at:number,source:string)=>{
    if(/^["'a-zA-Z_]/.test(token))return token;
    if(token==='×')return '*';
    if(token==='÷')return '/';
    if(token==='−')return '-';
    if(token==='٫'||token===',')return /[0-9٠-٩]/.test(source[at-1]??'')&&/[0-9٠-٩]/.test(source[at+1]??'')?'.':token;
    return String(token.charCodeAt(0)-1632);
  });
  const allowed = new Set(names.map(name => name.toUpperCase()));
  let position = 0;
  let failure: Extract<Result, { ok: false }> | undefined;
  const digit = (at: number) => text[at] !== undefined && text[at] >= '0' && text[at] <= '9';

  function token(): TypedToken {
    while (position < text.length && /\s/.test(text[position])) position++;
    const start = position;
    const character = text[position] ?? '';
    if (character === '"' || character === "'") {
      position++;
      while (position < text.length && text[position] !== character) position++;
      if (position < text.length) position++;
    } else if (/[A-Za-z_]/.test(character)) {
      position++;
      while (/[A-Za-z0-9_]/.test(text[position] ?? '')) position++;
    } else if (digit(position)) {
      while (digit(position)) position++;
      if (text[position] === '.' && digit(position + 1)) {
        position++;
        while (digit(position)) position++;
      }
    } else if ((character === '<' || character === '>')
      && (text[position + 1] === '=' || (character === '<' && text[position + 1] === '>'))) {
      position += 2;
    } else if (position < text.length) {
      position++;
    }
    return { text: text.slice(start, position), start, end: position };
  }

  let current = token();
  function advance(): TypedToken {
    const previous = current;
    current = token();
    return previous;
  }
  function close(): boolean {
    if (current.text !== ')') return false;
    advance();
    return true;
  }
  function fail(code: Code, at: TypedToken = current): undefined {
    failure = { ok: false, code, start: at.start, end: at.end };
    return undefined;
  }
  function combine(left: TypedNode, op: TypedToken, operator: BinaryOperator, right: TypedNode): TypedNode | undefined {
    const depth = Math.max(left.depth, right.depth) + 1;
    if (depth > 32) return fail('LIMIT', op);
    return {
      expression: { kind: 'binary', op: operator, left: left.expression, right: right.expression },
      depth,
      direct: false,
    };
  }
  function unaryNode(op: '+' | '-' | 'NOT', operand: TypedNode, at: TypedToken): TypedNode | undefined {
    const depth = operand.depth + 1;
    if (depth > 32) return fail('LIMIT', at);
    return { expression: { kind: 'unary', op, operand: operand.expression }, depth, direct: false };
  }

  function primary(nesting: number): TypedNode | undefined {
    if (current.text === '(') {
      const open = advance();
      if (nesting >= 32) return fail('LIMIT', open);
      const inner = or(nesting + 1);
      if (!inner) return undefined;
      if (!close()) return fail('EXPECTED_CLOSE');
      return { ...inner, direct: false };
    }
    const valueToken = current;
    if (/^[0-9]+(?:\.[0-9]+)?$/.test(valueToken.text)) {
      advance();
      if (valueToken.text.includes('.')) {
        const value = Number(valueToken.text);
        if (!Number.isFinite(value)) return fail('INVALID_INTEGER', valueToken);
        return { expression: { kind: 'real', value: value === 0 ? 0 : value }, depth: 1, direct: true };
      }
      const value = Number(valueToken.text);
      if (!Number.isSafeInteger(value)) return fail('INVALID_INTEGER', valueToken);
      return { expression: { kind: 'integer', value: value === 0 ? 0 : value }, depth: 1, direct: true };
    }
    if (/^[A-Za-z][A-Za-z0-9_]*$/.test(valueToken.text)) {
      advance();
      const upper = valueToken.text.toUpperCase();
      if (upper === 'TRUE' || upper === 'FALSE') {
        return { expression: { kind: 'boolean', value: upper === 'TRUE' }, depth: 1, direct: true };
      }
      if (typedReserved.has(upper)) return fail('EXPECTED_VALUE', valueToken);
      if (!allowed.has(upper)) return fail('UNKNOWN_NAME', valueToken);
      return { expression: { kind: 'name', name: upper }, depth: 1, direct: false };
    }
    if (valueToken.text[0] === '"' || valueToken.text[0] === "'") {
      advance();
      const quote = valueToken.text[0];
      if (valueToken.text.length < 2 || !valueToken.text.endsWith(quote)) return fail('EXPECTED_VALUE', valueToken);
      const value = valueToken.text.slice(1, -1);
      if (notText.test(value)) return fail('EXPECTED_VALUE', valueToken);
      if (quote === "'") {
        if ([...value].length !== 1) return fail('EXPECTED_VALUE', valueToken);
        return { expression: { kind: 'char', value }, depth: 1, direct: true };
      }
      return { expression: { kind: 'string', value }, depth: 1, direct: true };
    }
    return fail('EXPECTED_VALUE');
  }
  function power(nesting: number): TypedNode | undefined {
    let left = primary(nesting);
    if (!left) return undefined;
    if (current.text === '^') {
      const op = advance();
      const right = unary(nesting);
      if (!right) return undefined;
      left = combine(left, op, '^', right);
      if (!left) return undefined;
    }
    return left;
  }
  function unary(nesting: number): TypedNode | undefined {
    const word = current.text.toUpperCase();
    if (word === 'NOT' || current.text === '+' || current.text === '-') {
      const op = advance();
      const operand = unary(nesting);
      if (!operand) return undefined;
      const operator = word === 'NOT' ? 'NOT' : op.text as '+' | '-';
      if (operator !== 'NOT' && operand.direct
        && (operand.expression.kind === 'integer' || operand.expression.kind === 'real')) {
        const value = (operator === '-' ? -operand.expression.value : operand.expression.value);
        return {
          expression: { kind: operand.expression.kind, value: value === 0 ? 0 : value },
          depth: 1,
          direct: false,
        };
      }
      return unaryNode(operator, operand, op);
    }
    return power(nesting);
  }
  function product(nesting: number): TypedNode | undefined {
    let left = unary(nesting);
    while (left) {
      const upper = current.text.toUpperCase();
      const operator: BinaryOperator | undefined = current.text === '*' ? '*'
        : current.text === '/' ? '/'
        : upper === 'DIV' ? 'DIV'
        : upper === 'MOD' ? 'MOD'
        : undefined;
      if (!operator) break;
      const op = advance();
      const right = unary(nesting);
      if (!right) return undefined;
      left = combine(left, op, operator, right);
    }
    return left;
  }
  function sum(nesting: number): TypedNode | undefined {
    let left = product(nesting);
    while (left && (current.text === '+' || current.text === '-')) {
      const operator = current.text as '+' | '-';
      const op = advance();
      const right = product(nesting);
      if (!right) return undefined;
      left = combine(left, op, operator, right);
    }
    return left;
  }
  function comparison(nesting: number): TypedNode | undefined {
    let left = sum(nesting);
    if (!left) return undefined;
    if (comparisonOps.has(current.text)) {
      const operator = current.text as BinaryOperator;
      const op = advance();
      const right = sum(nesting);
      if (!right) return undefined;
      left = combine(left, op, operator, right);
      if (!left) return undefined;
    }
    if (comparisonOps.has(current.text)) return fail('UNEXPECTED_TOKEN');
    return left;
  }
  function and(nesting: number): TypedNode | undefined {
    let left = comparison(nesting);
    while (left && current.text.toUpperCase() === 'AND') {
      const op = advance();
      const right = comparison(nesting);
      if (!right) return undefined;
      left = combine(left, op, 'AND', right);
    }
    return left;
  }
  function or(nesting: number): TypedNode | undefined {
    let left = and(nesting);
    while (left && current.text.toUpperCase() === 'OR') {
      const op = advance();
      const right = and(nesting);
      if (!right) return undefined;
      left = combine(left, op, 'OR', right);
    }
    return left;
  }

  const parsed = or(0);
  if (!parsed) return failure!;
  if (current.text !== '') return { ok: false, code: 'UNEXPECTED_TOKEN', start: current.start, end: current.end };
  return { ok: true, expression: parsed.expression };
}
