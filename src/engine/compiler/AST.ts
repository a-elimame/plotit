
/* ==========================================
   Program
========================================== */

export interface ProgramNode {
  kind: 'Program';
  body: StatementNode[];
}


/* ==========================================
   Statements
========================================== */

export type StatementNode =
  | ExpressionStatementNode
  | VariableAssignmentNode
  | FunctionDefinitionNode
  | ConditionStatementNode;


export interface ExpressionStatementNode {
  kind: 'ExpressionStatement';
  expression: ExpressionNode;
}


export interface VariableAssignmentNode {
  kind: 'VariableAssignment';
  name: string;
  value: ExpressionNode;
}


export interface FunctionDefinitionNode {
  kind: 'FunctionDefinition';
  name: string;
  parameters: string[];
  body: ExpressionNode;
}


export interface ConditionStatementNode {
  kind: 'ConditionStatement';
  comparison: ComparisonNode;
}


/* ==========================================
   Comparison
========================================== */

export type ComparisonOperator =
  | '='
  | '!='
  | '<'
  | '>'
  | '<='
  | '>=';


export interface ComparisonNode {
  kind: 'Comparison';
  operator: ComparisonOperator;
  left: ExpressionNode;
  right: ExpressionNode;
}


/* ==========================================
   Expressions
========================================== */

export type ExpressionNode =
  | NumberLiteralNode
  | IdentifierNode
  | UnaryExpressionNode
  | BinaryExpressionNode
  | FunctionCallNode
  | FactorialNode
  | IndexExpressionNode
  | DerivativeNode
  | IndefiniteIntegralNode
  | DefiniteIntegralNode
  | SummationExpressionNode
  | FiniteProductExpressionNode;


/* ==========================================
   Literals and identifiers
========================================== */

export interface NumberLiteralNode {
  kind: 'NumberLiteral';
  value: number;
  raw: string;
}


export interface IdentifierNode {
  kind: 'Identifier';
  name: string;
}


/* ==========================================
   Unary expressions
========================================== */

export type UnaryOperator =
  | '+'
  | '-';


export interface UnaryExpressionNode {
  kind: 'UnaryExpression';
  operator: UnaryOperator;
  operand: ExpressionNode;
}


/* ==========================================
   Binary expressions
========================================== */

export type BinaryOperator =
  | '+'
  | '-'
  | '*'
  | '/'
  | '%'
  | '^';


export interface BinaryExpressionNode {
  kind: 'BinaryExpression';
  operator: BinaryOperator;
  left: ExpressionNode;
  right: ExpressionNode;
}


/* ==========================================
   Function calls
========================================== */

export interface FunctionCallNode {
  kind: 'FunctionCall';
  callee: string;
  arguments: ExpressionNode[];
}


/* ==========================================
   Factorial
========================================== */

export interface FactorialNode {
  kind: 'Factorial';
  operand: ExpressionNode;
}


/* ==========================================
   Indexing
========================================== */

export interface IndexExpressionNode {
  kind: 'IndexExpression';
  object: ExpressionNode;
  index: ExpressionNode;
}


/* ==========================================
   Differentiation
========================================== */

export interface DerivativeNode {
  kind: 'Derivative';
  expression: ExpressionNode;
  variable: string;
  order: number;
}


/* ==========================================
   Indefinite integration
========================================== */

export interface IndefiniteIntegralNode {
  kind: 'IndefiniteIntegral';
  expression: ExpressionNode;
  variable: string;
}


/* ==========================================
   Definite integration
========================================== */

export interface DefiniteIntegralNode {
  kind: 'DefiniteIntegral';
  expression: ExpressionNode;
  variable: string;
  lowerBound: ExpressionNode;
  upperBound: ExpressionNode;
}


/* ==========================================
   Finite summation
========================================== */

/**
 * Represents an inclusive finite summation.
 *
 * Example:
 *
 * sum(i^2, i, 1, 5)
 *
 * Corresponds to:
 *
 * Σ(i²), where i = 1, 2, 3, 4, 5.
 *
 * The index variable is locally scoped to this node.
 */
export interface SummationExpressionNode {
  kind: 'SummationExpression';

  expression: ExpressionNode;

  variable: string;

  lowerBound: ExpressionNode;

  upperBound: ExpressionNode;
}


/* ==========================================
   Finite product
========================================== */

/**
 * Represents an inclusive finite product.
 *
 * Example:
 *
 * product(i, i, 1, 5)
 *
 * Corresponds to:
 *
 * Π(i), where i = 1, 2, 3, 4, 5.
 *
 * The index variable is locally scoped to this node.
 */
export interface FiniteProductExpressionNode {
  kind: 'FiniteProductExpression';

  expression: ExpressionNode;

  variable: string;

  lowerBound: ExpressionNode;

  upperBound: ExpressionNode;
}
