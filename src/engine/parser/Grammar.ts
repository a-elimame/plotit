import Rule from './Rule.ts';

export const T = (name: string) => `t/${name}`;
export const V = (name: string) => `v/${name}`;

export const MATH_GRAMMAR: Rule[] = [

  new Rule('START', [
    V('STATEMENT'),
    T('EOF'),
  ]),

  new Rule('STATEMENT', [V('FUNCTION_DEFINITION')]),
  new Rule('STATEMENT', [V('ASSIGNMENT')]),
  new Rule('STATEMENT', [V('CONDITION')]),
  new Rule('STATEMENT', [V('EXPRESSION')]),

  new Rule('ASSIGNMENT', [
    T('ID'),
    T('ASSIGN'),
    V('EXPRESSION'),
  ]),

  new Rule('FUNCTION_DEFINITION', [
    T('ID'),
    T('LPAREN'),
    V('PARAMETER_LIST'),
    T('RPAREN'),
    T('ASSIGN'),
    V('EXPRESSION'),
  ]),

  new Rule('FUNCTION_DEFINITION', [
    T('ID'),
    T('LPAREN'),
    T('RPAREN'),
    T('ASSIGN'),
    V('EXPRESSION'),
  ]),

  new Rule('PARAMETER_LIST', [T('ID')]),

  new Rule('PARAMETER_LIST', [
    T('ID'),
    T('COMMA'),
    V('PARAMETER_LIST'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('EQUALS'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('NOT_EQUALS'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('LESS_THAN'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('GREATER_THAN'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('LESS_EQUAL'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    V('EXPRESSION'),
    T('GREATER_EQUAL'),
    V('EXPRESSION'),
  ]),

  new Rule('CONDITION', [
    T('LPAREN'),
    V('CONDITION'),
    T('RPAREN'),
  ]),

  new Rule('EXPRESSION', [V('ADDITIVE')]),

  new Rule('ADDITIVE', [
    V('ADDITIVE'),
    T('PLUS'),
    V('MULTIPLICATIVE'),
  ]),

  new Rule('ADDITIVE', [
    V('ADDITIVE'),
    T('MINUS'),
    V('MULTIPLICATIVE'),
  ]),

  new Rule('ADDITIVE', [V('MULTIPLICATIVE')]),

  new Rule('MULTIPLICATIVE', [
    V('MULTIPLICATIVE'),
    T('MULTIPLY'),
    V('UNARY'),
  ]),

  new Rule('MULTIPLICATIVE', [
    V('MULTIPLICATIVE'),
    T('DIVIDE'),
    V('UNARY'),
  ]),

  new Rule('MULTIPLICATIVE', [
    V('MULTIPLICATIVE'),
    T('MODULO'),
    V('UNARY'),
  ]),

  new Rule('MULTIPLICATIVE', [V('UNARY')]),

  new Rule('UNARY', [
    T('PLUS'),
    V('UNARY'),
  ]),

  new Rule('UNARY', [
    T('MINUS'),
    V('UNARY'),
  ]),

  new Rule('UNARY', [V('POWER')]),

  new Rule('POWER', [
    V('POSTFIX'),
    T('POWER'),
    V('UNARY'),
  ]),

  new Rule('POWER', [V('POSTFIX')]),

  new Rule('POSTFIX', [V('PRIMARY')]),

  new Rule('POSTFIX', [
    V('POSTFIX'),
    T('FACTORIAL'),
  ]),

  new Rule('POSTFIX', [
    V('POSTFIX'),
    T('LBRACKET'),
    V('EXPRESSION'),
    T('RBRACKET'),
  ]),

  new Rule('PRIMARY', [T('NUM')]),
  new Rule('PRIMARY', [T('ID')]),
  new Rule('PRIMARY', [V('FUNCTION_CALL')]),
  new Rule('PRIMARY', [V('DIFFERENTIATION')]),
  new Rule('PRIMARY', [V('INTEGRATION')]),

  new Rule('PRIMARY', [
    T('LPAREN'),
    V('EXPRESSION'),
    T('RPAREN'),
  ]),

  new Rule('FUNCTION_CALL', [
    T('ID'),
    T('LPAREN'),
    V('ARGUMENT_LIST'),
    T('RPAREN'),
  ]),

  new Rule('FUNCTION_CALL', [
    T('ID'),
    T('LPAREN'),
    T('RPAREN'),
  ]),

  new Rule('ARGUMENT_LIST', [V('EXPRESSION')]),

  new Rule('ARGUMENT_LIST', [
    V('EXPRESSION'),
    T('COMMA'),
    V('ARGUMENT_LIST'),
  ]),

  new Rule('DIFFERENTIATION', [
    T('DIFF'),
    T('LPAREN'),
    V('EXPRESSION'),
    T('COMMA'),
    T('ID'),
    T('RPAREN'),
  ]),

  new Rule('DIFFERENTIATION', [
    T('DIFF'),
    T('LPAREN'),
    V('EXPRESSION'),
    T('COMMA'),
    T('ID'),
    T('COMMA'),
    T('NUM'),
    T('RPAREN'),
  ]),

  new Rule('INTEGRATION', [
    T('INTEGRATE'),
    T('LPAREN'),
    V('EXPRESSION'),
    T('COMMA'),
    T('ID'),
    T('RPAREN'),
  ]),

  new Rule('INTEGRATION', [
    T('INTEGRATE'),
    T('LPAREN'),
    V('EXPRESSION'),
    T('COMMA'),
    T('ID'),
    T('COMMA'),
    V('EXPRESSION'),
    T('COMMA'),
    V('EXPRESSION'),
    T('RPAREN'),
  ]),

];
