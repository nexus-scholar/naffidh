const keywords = new Set(`ALGORITHM CONST VAR BEGIN END READ WRITE IF THEN ELSE ENDIF
  WHILE DO ENDWHILE FOR TO ENDFOR`.split(/\s+/));
const types = new Set(`INTEGER REAL BOOLEAN CHAR STRING`.split(/\s+/));
const literals = new Set(['TRUE', 'FALSE']);
const wordOperators = new Set(['AND', 'OR', 'NOT', 'DIV', 'MOD']);
const blockOpens = new Map([
  ['BEGIN', 'END'],
  ['IF', 'ENDIF'],
  ['WHILE', 'ENDWHILE'],
  ['FOR', 'ENDFOR'],
]);
const blockCloses = new Set(blockOpens.values());

const isLetter = (code: number) => (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
const isAsciiDigit = (code: number) => code >= 48 && code <= 57;
const isDigit = (code: number) => isAsciiDigit(code) || (code >= 1632 && code <= 1641);
const isSpace = (code: number) =>
  code === 32 || (code >= 9 && code <= 13) || code === 0xa0 || code === 0x1680
  || (code >= 0x2000 && code <= 0x200a) || code === 0x2028 || code === 0x2029
  || code === 0x202f || code === 0x205f || code === 0x3000 || code === 0xfeff;

function scanQuoted(text: string, start: number, quote: number): number {
  let i = start + 1;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (code === quote) return i + 1;
    if (code === 10 || code === 13) return i;
    i++;
  }
  return i;
}

function scanNumber(text: string, start: number): number {
  let i = start;
  while (i < text.length && isDigit(text.charCodeAt(i))) i++;
  const separator = text.charCodeAt(i);
  if ((separator === 46 || separator === 0x066b || separator === 44) && isDigit(text.charCodeAt(i + 1))) {
    i++;
    while (i < text.length && isDigit(text.charCodeAt(i))) i++;
  }
  return i;
}

/** Tokenize pseudocode and mark the matching delimiter pair at the caret. */
export function tokens(text: string, caret: number): {start: number; end: number; kind: string; matched: boolean}[] {
  const result: {start: number; end: number; kind: string; matched: boolean}[] = [];
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (isSpace(code)) {
      i++;
      continue;
    }
    const start = i;
    if (code === 34 || code === 39) {
      i = scanQuoted(text, i, code);
      result.push({ start, end: i, kind: 'literal', matched: false });
      continue;
    }
    if (isLetter(code)) {
      i++;
      while (i < text.length) {
        const next = text.charCodeAt(i);
        if (!isLetter(next) && !isAsciiDigit(next) && next !== 95) break;
        i++;
      }
      const word = text.slice(start, i).toUpperCase();
      const kind = keywords.has(word) ? 'keyword'
        : types.has(word) ? 'type'
        : literals.has(word) ? 'literal'
        : wordOperators.has(word) ? 'operator'
        : 'name';
      result.push({ start, end: i, kind, matched: false });
      continue;
    }
    if (isDigit(code)) {
      i = scanNumber(text, i);
      result.push({ start, end: i, kind: 'number', matched: false });
      continue;
    }
    const next = text.charCodeAt(i + 1);
    const pair = (code === 58 && next === 61)
      || (code === 60 && (next === 62 || next === 61))
      || (code === 62 && next === 61);
    if (pair) {
      i += 2;
    } else {
      const point = text.codePointAt(i)!;
      i += point > 0xffff ? 2 : 1;
    }
    result.push({ start, end: i, kind: 'operator', matched: false });
  }

  const partner = new Int32Array(result.length).fill(-1);
  const parens: number[] = [];
  const blocks: {index: number; close: string; alternate?:number}[] = [];
  const branches=new Map<number,number>();
  for (let index = 0; index < result.length; index++) {
    const token = result[index];
    const raw = text.slice(token.start, token.end);
    if (token.kind === 'operator') {
      if (raw === '(') {
        parens.push(index);
      } else if (raw === ')') {
        const open = parens.pop();
        if (open !== undefined) {
          partner[open] = index;
          partner[index] = open;
        }
      }
    } else if (token.kind === 'keyword') {
      const word = raw.toUpperCase();
      const close = blockOpens.get(word);
      if (close) {
        blocks.push({ index, close });
      } else if(word==='ELSE'){
        const open=blocks.at(-1);
        if(open?.close==='ENDIF')open.alternate=index;
      } else if (blockCloses.has(word)) {
        const open = blocks.at(-1);
        if (open && open.close === word) {
          blocks.pop();
          partner[open.index] = index;
          partner[index] = open.index;
          if(open.alternate!==undefined){
            branches.set(open.index,open.alternate);
            partner[open.alternate]=open.index;
          }
        }
      }
    }
  }

  let target = -1;
  if (Number.isFinite(caret) && caret >= 0) {
    for (let index = 0; index < result.length; index++) {
      const token = result[index];
      if (token.start <= caret && caret < token.end) {
        target = index;
        break;
      }
    }
    if (target < 0 || partner[target]<0 || text[caret-1]===')') {
      for (let index = 0; index < result.length; index++) {
        if (result[index].end === caret && partner[index]>=0) {
          target = index;
          break;
        }
      }
    }
  }
  if (target >= 0) {
    const other = partner[target];
    if (other >= 0) {
      result[target].matched = true;
      result[other].matched = true;
      const start=Math.min(target,other);
      const alternate=branches.get(start);
      if(alternate!==undefined){
        result[alternate].matched=true;
        result[partner[start]].matched=true;
      }
    }
  }
  return result;
}
