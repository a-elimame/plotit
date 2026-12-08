
import Rule from './Rule.ts';

export const T = (name: string) => `t/${name}`;
export const V = (name: string) => `v/${name}`;

export const MATH_GRAMMAR: Rule[] = [

  // ==========================================
  // START
  // ==========================================

  new Rule('START', [
    V('STATEMENT'),
    T('EOF'),
  ]),


  // ==========================================
  // STATEMENTS
  // ==========================================

  new Rule('STATEMENT', [V('FUNCTION_DEFINITION')]),
  new Rule('STATEMENT', [V('ASSIGNMENT')]),
  new Rule('STATEMENT', [V('CONDITION')]),
  new Rule('STATEMENT', [V('EXPRESSION')]),


  // ==========================================
  // ASSIGNMENT
  // ==========================================

  new Rule('ASSIGNMENT', [
    T('ID'),
    T('ASSIGN'),
    V('EXPRESSION'),
  ]),


  // ==========================================
  // FUNCTION DEFINITIONS
  // ==========================================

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


  // ==========================================
  // PARAMETER LIST
  // ==========================================

  new Rule('PARAMETER_LIST', [T('ID')]),

  new Rule('PARAMETER_LIST', [
    T('ID'),
    T('COMMA'),
    V('PARAMETER_LIST'),
  ]),


  // ==========================================
  // CONDITIONS
  // ==========================================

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


  // ==========================================
  // EXPRESSIONS
  // ==========================================

  new Rule('EXPRESSION', [
    V('ADDITIVE'),
  ]),


  // ==========================================
  // ADDITION AND SUBTRACTION
  // ==========================================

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

  new Rule('ADDITIVE', [
    V('MULTIPLICATIVE'),
  ]),


  // ==========================================
  // MULTIPLICATION, DIVISION AND MODULO
  // ==========================================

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

  new Rule('MULTIPLICATIVE', [
    V('UNARY'),
  ]),


  // ==========================================
  // UNARY OPERATORS
  // ==========================================

  new Rule('UNARY', [
    T('PLUS'),
    V('UNARY'),
  ]),

  new Rule('UNARY', [
    T('MINUS'),
    V('UNARY'),
  ]),

  new Rule('UNARY', [
    V('POWER'),
  ]),


  // ==========================================
  // POWER
  // ==========================================

  new Rule('POWER', [
    V('POSTFIX'),
    T('POWER'),
    V('UNARY'),
  ]),

  new Rule('POWER', [
    V('POSTFIX'),
  ]),


  // ==========================================
  // POSTFIX OPERATIONS
  // ==========================================

  new Rule('POSTFIX', [
    V('PRIMARY'),
  ]),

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


  // ==========================================
  // PRIMARY EXPRESSIONS
  // ==========================================

  new Rule('PRIMARY', [T('NUM')]),
  new Rule('PRIMARY', [T('ID')]),

  new Rule('PRIMARY', [V('FUNCTION_CALL')]),
  new Rule('PRIMARY', [V('DIFFERENTIATION')]),
  new Rule('PRIMARY', [V('INTEGRATION')]),

  // New finite mathematical operators.
  new Rule('PRIMARY', [V('SUMMATION')]),
  new Rule('PRIMARY', [V('FINITE_PRODUCT')]),

  new Rule('PRIMARY', [
    T('LPAREN'),
    V('EXPRESSION'),
    T('RPAREN'),
  ]),


  // ==========================================
  // FUNCTION CALLS
  // ==========================================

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


  // ==========================================
  // FUNCTION ARGUMENT LIST
  // ==========================================

  new Rule('ARGUMENT_LIST', [
    V('EXPRESSION'),
  ]),

  new Rule('ARGUMENT_LIST', [
    V('EXPRESSION'),
    T('COMMA'),
    V('ARGUMENT_LIST'),
  ]),


  // ==========================================
  // DIFFERENTIATION
  // ==========================================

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


  // ==========================================
  // INTEGRATION
  // ==========================================

  // Indefinite integral:
  // integrate(expression, variable)

  new Rule('INTEGRATION', [
    T('INTEGRATE'),
    T('LPAREN'),
    V('EXPRESSION'),
    T('COMMA'),
    T('ID'),
    T('RPAREN'),
  ]),

  // Definite integral:
  // integrate(expression, variable, lower, upper)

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


  // ==========================================
  // FINITE SUMMATION
  // ==========================================

  // sum(expression, index, lower, upper)
  //
  // Example:
  // sum(i^2, i, 1, 5)
  //
  // Mathematical representation:
  // Σ(i^2), where i ranges from 1 to 5.

  new Rule('SUMMATION', [
    T('SUM'),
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


  // ==========================================
  // FINITE PRODUCT
  // ==========================================

  // product(expression, index, lower, upper)
  //
  // The alias prod() is tokenized as PRODUCT too.
  //
  // Example:
  // product(i, i, 1, 5)

  new Rule('FINITE_PRODUCT', [
    T('PRODUCT'),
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
