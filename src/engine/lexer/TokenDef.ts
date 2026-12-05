
import Token from './Token';

export class TokenDef {
  name: string;
  pattern: string;
  priorTo: TokenDef[];
  isTerminal: boolean;

  constructor(
    name: string,
    pattern: string,
    priorTo: TokenDef[],
    isTerminal: boolean
  ) {
    this.name = name;
    this.pattern = pattern;
    this.priorTo = priorTo;
    this.isTerminal = isTerminal;
  }
}

export const EOF = new Token('EOF', '');

const ID = new TokenDef(
  'ID',
  '^[a-zA-Z_][a-zA-Z_0-9]*$',
  [],
  false
);

const NUM = new TokenDef(
  'NUM',
  '^(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)(?:[eE][+-]?[0-9]+)?$',
  [],
  false
);

const LPAREN = new TokenDef('LPAREN', '^\\($', [], true);
const RPAREN = new TokenDef('RPAREN', '^\\)$', [], true);

const LBRACKET = new TokenDef('LBRACKET', '^\\[$', [], true);
const RBRACKET = new TokenDef('RBRACKET', '^\\]$', [], true);

const LBRACE = new TokenDef('LBRACE', '^\\{$', [], true);
const RBRACE = new TokenDef('RBRACE', '^\\}$', [], true);

const PLUS = new TokenDef('PLUS', '^\\+$', [], true);
const MINUS = new TokenDef('MINUS', '^-$', [], true);
const MULTIPLY = new TokenDef('MULTIPLY', '^\\*$', [], true);
const DIVIDE = new TokenDef('DIVIDE', '^/$', [], true);
const POWER = new TokenDef('POWER', '^\\^$', [], true);
const MODULO = new TokenDef('MODULO', '^%$', [], true);

const FACTORIAL = new TokenDef('FACTORIAL', '^!$', [], true);

const NOT_EQUALS = new TokenDef(
  'NOT_EQUALS',
  '^!=$',
  [FACTORIAL],
  true
);

const LESS_THAN = new TokenDef('LESS_THAN', '^<$', [], true);

const LESS_EQUAL = new TokenDef(
  'LESS_EQUAL',
  '^<=$',
  [LESS_THAN],
  true
);

const GREATER_THAN = new TokenDef('GREATER_THAN', '^>$', [], true);

const GREATER_EQUAL = new TokenDef(
  'GREATER_EQUAL',
  '^>=$',
  [GREATER_THAN],
  true
);

const EQUALS = new TokenDef('EQUALS', '^=$', [], true);
const COMMA = new TokenDef('COMMA', '^,$', [], true);

const DIFF = new TokenDef('DIFF', '^diff$', [ID], true);

const INTEGRATE = new TokenDef(
  'INTEGRATE',
  '^integrate$',
  [ID],
  true
);

const ASSIGN = new TokenDef('ASSIGN', '^:=$', [], true);

export const TOKENS_DEF: TokenDef[] = [
  ID,
  NUM,

  LPAREN,
  RPAREN,

  LBRACKET,
  RBRACKET,

  LBRACE,
  RBRACE,

  PLUS,
  MINUS,
  MULTIPLY,
  DIVIDE,
  POWER,
  MODULO,
  FACTORIAL,

  NOT_EQUALS,
  LESS_EQUAL,
  GREATER_EQUAL,
  LESS_THAN,
  GREATER_THAN,
  EQUALS,

  COMMA,

  DIFF,
  INTEGRATE,
  ASSIGN,
];
