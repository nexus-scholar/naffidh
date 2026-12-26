import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tokens} from '../src/editors/code-tokens.ts';

const texts=(source:string)=>tokens(source,-1).map(token=>source.slice(token.start,token.end));
const matched=(source:string,caret:number)=>{
  const list=tokens(source,caret);
  return list.filter(token=>token.matched).map(token=>source.slice(token.start,token.end));
};

test('classifies pseudocode tokens with UTF-16 ranges',()=>{
  const source='IF X >= 1.5 THEN WRITE("A(") ELSE READ(y); ENDIF';
  const list=tokens(source,-1);
  assert.deepEqual(list.map(token=>source.slice(token.start,token.end)),
    ['IF','X','>=','1.5','THEN','WRITE','(','"A("',')','ELSE','READ','(','y',')',';','ENDIF']);
  assert.deepEqual(list.map(token=>token.kind),
    ['keyword','name','operator','number','keyword','keyword','operator','literal','operator',
      'keyword','keyword','operator','name','operator','operator','keyword']);
  for(const token of list){
    assert.equal(token.matched,false);
    assert.ok(token.start>=0&&token.end<=source.length&&token.start<token.end);
  }
  assert.deepEqual(tokens('',0),[]);
  assert.deepEqual(tokens('   \n\t ',-1),[]);
});

test('recognizes types, literals, word operators and notation case-insensitively',()=>{
  const source='algorithm demo const Flag = true; var n: integer; c: char; r: real; b: boolean; s: string;';
  const list=tokens(source,-1);
  const kind=(word:string)=>list.find(token=>source.slice(token.start,token.end).toLowerCase()===word)!.kind;
  assert.equal(kind('algorithm'),'keyword');
  assert.equal(kind('demo'),'name');
  assert.equal(kind('integer'),'type');
  assert.equal(kind('real'),'type');
  assert.equal(kind('boolean'),'type');
  assert.equal(kind('char'),'type');
  assert.equal(kind('string'),'type');
  assert.equal(kind('true'),'literal');

  const operators='A AND B OR NOT C DIV D MOD E';
  const opList=tokens(operators,-1);
  for(const token of opList){
    const word=operators.slice(token.start,token.end);
    if(['AND','OR','NOT','DIV','MOD'].includes(word)) assert.equal(token.kind,'operator',word);
  }
  assert.deepEqual(texts('X := 2; Y ← X × 2 ÷ 1 − 1; X <> 1; X <= 2; X >= 0'),
    ['X',':=','2',';','Y','←','X','×','2','÷','1','−','1',';','X','<>','1',';','X','<=','2',';','X','>=','0']);
  assert.deepEqual(texts('"not a keyword IF END" \'(\' TRUE FALSE'),
    ['"not a keyword IF END"',"'('",'TRUE','FALSE']);
  assert.deepEqual(tokens("'('",-1).map(token=>token.kind),['literal']);
});

test('tokenizes integer, real, Arabic-Indic and decimal-comma numbers',()=>{
  const source='0 42 3.14 1,5 ٣٫٢٥ ٧';
  const list=tokens(source,-1);
  assert.deepEqual(list.map(token=>source.slice(token.start,token.end)),['0','42','3.14','1,5','٣٫٢٥','٧']);
  for(const token of list) assert.equal(token.kind,'number');
  assert.deepEqual(texts('VAR A, B: INTEGER;'),['VAR','A',',','B',':','INTEGER',';']);
});

test('matches nested parentheses at the caret from either end',()=>{
  const source='((X))';
  assert.deepEqual(matched(source,0),['(',')']);
  const outer=tokens(source,0).filter(token=>token.matched);
  assert.deepEqual(outer.map(token=>[token.start,token.end]),[[0,1],[4,5]]);
  assert.deepEqual(matched(source,1),['(',')']);
  const inner=tokens(source,1).filter(token=>token.matched);
  assert.deepEqual(inner.map(token=>[token.start,token.end]),[[1,2],[3,4]]);
  assert.deepEqual(matched(source,2),['(',')']);
  assert.deepEqual(tokens(source,4).filter(t=>t.matched).map(t=>t.start),[1,3]);
  assert.deepEqual(matched(source,3),['(',')']);
  assert.deepEqual(matched(source,4),['(',')']);
  assert.deepEqual(tokens(source,3).filter(token=>token.matched).map(token=>[token.start,token.end]),[[1,2],[3,4]]);
});

test('ignores parentheses and keywords inside quoted text',()=>{
  const source='BEGIN WRITE("END ) IF ("); WRITE(\')\'); END';
  assert.deepEqual(matched(source,source.indexOf('BEGIN')),['BEGIN','END']);
  assert.deepEqual(matched(source,source.length-1),['BEGIN','END']);
  assert.deepEqual(matched(source,source.indexOf('"')+1),[]);
  assert.deepEqual(matched(source,source.indexOf('(')),['(',')']);
  const open=source.indexOf('(');
  const pair=tokens(source,open).filter(token=>token.matched);
  assert.deepEqual(pair.map(token=>source.slice(token.start,token.end)),['(',')']);
  const literalEnd=source.indexOf('"',source.indexOf('"')+1);
  assert.equal(pair[1].start,source.indexOf(')',literalEnd));
  assert.deepEqual(texts('IF "(" THEN ENDIF'),['IF','"("','THEN','ENDIF']);
});

test('matches nested loops, conditionals and ELSE without breaking pairs',()=>{
  const source=`BEGIN
  FOR I := 1 TO 2 DO
    WHILE X > 0 DO
      IF X = 1 THEN WRITE(1); ELSE WRITE(2); ENDIF;
    ENDWHILE;
  ENDFOR;
END`;
  const pairs=[
    [source.indexOf('BEGIN'),'BEGIN','END'],
    [source.indexOf('FOR'),'FOR','ENDFOR'],
    [source.indexOf('WHILE'),'WHILE','ENDWHILE'],
    [source.indexOf('IF'),'IF','ENDIF'],
    [source.indexOf('ENDFOR'),'FOR','ENDFOR'],
    [source.indexOf('ENDWHILE'),'WHILE','ENDWHILE'],
    [source.indexOf('ENDIF'),'IF','ENDIF'],
    [source.lastIndexOf('END'),'BEGIN','END'],
  ] as const;
  for(const [caret,first,second] of pairs) assert.deepEqual(matched(source,caret),first==='IF'?[first,'ELSE',second]:[first,second],String(caret));
  assert.deepEqual(matched(source,source.indexOf('ELSE')),['IF','ELSE','ENDIF']);
  assert.deepEqual(matched(source,source.indexOf('WRITE')),[]);
});

test('matches nested blocks of the same kind to the nearest partner',()=>{
  const source='IF X THEN IF Y THEN WRITE(1); ELSE WRITE(2); ENDIF; ENDIF;';
  const firstIf=source.indexOf('IF');
  const secondIf=source.indexOf('IF',firstIf+1);
  const firstEnd=source.indexOf('ENDIF');
  const secondEnd=source.indexOf('ENDIF',firstEnd+1);
  const expect=(caret:number,start:number,end:number)=>{
    const list=tokens(source,caret);
    const pair=list.filter(token=>token.matched&&source.slice(token.start,token.end)!=='ELSE');
    assert.equal(pair.length,2);
    assert.deepEqual(pair.map(token=>[token.start,token.end]),[[start,start+2],[end,end+5]]);
  };
  expect(firstIf,firstIf,secondEnd);
  expect(secondIf,secondIf,firstEnd);
  expect(firstEnd,secondIf,firstEnd);
  expect(secondEnd,firstIf,secondEnd);

  const blocks='BEGIN BEGIN END END';
  assert.deepEqual(tokens(blocks,0).filter(token=>token.matched).map(token=>[token.start,token.end]),[[0,5],[16,19]]);
  assert.deepEqual(tokens(blocks,6).filter(token=>token.matched).map(token=>[token.start,token.end]),[[6,11],[12,15]]);
});

test('leaves unmatched and crossing delimiters unmarked',()=>{
  assert.deepEqual(matched('((X)',0),[]);
  assert.deepEqual(matched('((X)',1),['(',')']);
  assert.deepEqual(matched(')(',0),[]);
  assert.deepEqual(matched('(',0),[]);
  assert.deepEqual(matched(')',0),[]);
  assert.deepEqual(matched('IF X THEN ENDWHILE',0),[]);
  assert.deepEqual(matched('BEGIN IF X THEN END',0),[]);
  assert.deepEqual(matched('ELSE ENDIF',0),[]);
  const crossing='BEGIN IF X THEN END ENDIF';
  assert.deepEqual(matched(crossing,crossing.indexOf('END END')),[]);
});

test('caret boundaries include token starts, interiors, ends and text end',()=>{
  const source='BEGIN END';
  for(const caret of [0,1,2,4,5,6,7,8,9]) assert.deepEqual(matched(source,caret),['BEGIN','END'],String(caret));
  for(const caret of [-1,10,Number.NaN,Number.POSITIVE_INFINITY]) assert.deepEqual(matched(source,caret),[],String(caret));
  const spaced='BEGIN  END';
  assert.deepEqual(matched(spaced,6),[]);
  assert.deepEqual(matched(spaced,5),['BEGIN','END']);
  assert.deepEqual(matched(spaced,7),['BEGIN','END']);
});

test('handles large input and deep nesting linearly without recursion',()=>{
  const unit='IF X > 0 THEN WRITE("literal ); ENDIF"); ELSE X := X - 1; ENDIF;\n';
  const large=unit.repeat(2000);
  const started=performance.now();
  const list=tokens(large,large.indexOf('IF'));
  const elapsed=performance.now()-started;
  assert.equal(list.filter(token=>token.matched).length,3);
  assert.ok(elapsed<2000,`took ${elapsed}ms`);
  assert.ok(list.length>30000);

  const depth=20000;
  const nested='('.repeat(depth)+'X'+')'.repeat(depth);
  const deep=tokens(nested,depth-1);
  assert.equal(deep.filter(token=>token.matched).length,2);
  assert.equal(deep[0].matched,false);
  assert.equal(deep[depth-1].matched,true);
  assert.equal(deep[depth+1].matched,true);
  assert.equal(deep[depth].kind,'name');
});
