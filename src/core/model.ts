/** Typed instructions, values and execution events shared by the engine and editor. */
export const primitives=['INTEGER','REAL','BOOLEAN','CHAR','STRING'] as const;
export type Primitive=typeof primitives[number];
export type Value=number|string|boolean;
export type BinaryOperator = '+' | '-' | '*' | '/' | 'DIV' | 'MOD' | '^'
  | '=' | '<>' | '<' | '>' | '<=' | '>=' | 'AND' | 'OR';
export type Literal =
  | { kind: 'integer'; value: number }
  | { kind: 'real'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'char'|'string'; value: string };
export type Expression = Literal
  | { kind: 'name'; name: string }
  | { kind:'unary'; op:'+'|'-'|'NOT'; operand:Expression }
  | { kind: 'binary'; op: BinaryOperator; left: Expression; right: Expression };

export type Statement = { id: string } & (
  | { kind: 'read'; target: string }
  | { kind: 'assign'; target: string; expression: Expression }
  | { kind: 'write'; expression: Expression }
  | { kind:'if'; condition:Expression; thenBody:readonly Statement[]; elseBody?:readonly Statement[] }
  | { kind:'while'; condition:Expression; body:readonly Statement[] }
  | { kind:'for'; counter:string; lower:Expression; upper:Expression; body:readonly Statement[] }
);

export interface Program {
  name: string;
  variables: readonly { name: string; type: Primitive }[];
  constants?: readonly { name:string; literal:Literal }[];
  body: readonly Statement[];
}

export type Memory = Readonly<Record<string, Value | null>>;
export type Step = Readonly<{
  nodeId: string;
  kind: Statement['kind'];
  branch?: 'then'|'else'|'skip';
  phase?:'init'|'test'|'increment';
  iteration?:number;
  before: Memory;
  after: Memory;
  value: Value;
  /** Only the value emitted by this step. */
  output: Value | null;
}>;

export type Fault = 'INVALID_NAME' | 'DUPLICATE_NAME' | 'INVALID_ID' | 'UNDECLARED'
  | 'PROTECTED_COUNTER'
  | 'TYPE_MISMATCH' | 'CONSTANT_TARGET' | 'DIVISION_BY_ZERO' | 'INVALID_REAL' | 'INVALID_TEXT'
  | 'UNINITIALIZED' | 'INVALID_INTEGER' | 'INPUT_REQUIRED' | 'STEP_LIMIT';
export type Run = { steps: readonly Step[] } & (
  | { status: 'done' }
  | { status: 'waiting' | 'error' | 'limited'; code: Fault; nodeId: string | null }
);
