// ==========================================
// Program
// ==========================================

export interface ProgramNode {
  kind: 'Program';
  body: StatementNode[];
}


// ==========================================
// Statements
// ==========================================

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

  // Both names are supported for compatibility with
  // the parser/tree conversion layer.
  condition?: ComparisonNode;
  comparison?: ComparisonNode;
}


// ==========================================
// Expressions
// ==========================================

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
  | FiniteProductExpressionNode
  | ComparisonNode;


// ==========================================
// Numbers and identifiers
// ==========================================

export interface NumberLiteralNode {
  kind: 'NumberLiteral';
  value: number;
  raw: string;
}


export interface IdentifierNode {
  kind: 'Identifier';
  name: string;
}


// ==========================================
// Unary expressions
// ==========================================

export type UnaryOperator = '+' | '-';


export interface UnaryExpressionNode {
  kind: 'UnaryExpression';
  operator: UnaryOperator;
  operand: ExpressionNode;
}


// ==========================================
// Binary expressions
// ==========================================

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


// ==========================================
// Comparisons
// ==========================================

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


// ==========================================
// Function calls
// ==========================================

export interface FunctionCallNode {
  kind: 'FunctionCall';
  name: string;
  arguments: ExpressionNode[];
}


// ==========================================
// Factorial
// ==========================================

export interface FactorialNode {
  kind: 'Factorial';
  operand: ExpressionNode;
}


// ==========================================
// Indexing
// ==========================================

export interface IndexExpressionNode {
  kind: 'IndexExpression';
  object: ExpressionNode;
  index: ExpressionNode;
}


// ==========================================
// Differentiation
// ==========================================

export interface DerivativeNode {
  kind: 'Derivative';
  expression: ExpressionNode;
  variable: string;
  order: number;
}


// ==========================================
// Integration
// ==========================================

export interface IndefiniteIntegralNode {
  kind: 'IndefiniteIntegral';
  expression: ExpressionNode;
  variable: string;
}


export interface DefiniteIntegralNode {
  kind: 'DefiniteIntegral';
  expression: ExpressionNode;
  variable: string;
  lowerBound: ExpressionNode;
  upperBound: ExpressionNode;
}


// ==========================================
// Summation
// ==========================================

export interface SummationExpressionNode {
  kind: 'SummationExpression';
  expression: ExpressionNode;
  variable: string;
  lowerBound: ExpressionNode;
  upperBound: ExpressionNode;
}


// ==========================================
// Finite product
// ==========================================

export interface FiniteProductExpressionNode {
  kind: 'FiniteProductExpression';
  expression: ExpressionNode;
  variable: string;
  lowerBound: ExpressionNode;
  upperBound: ExpressionNode;
}
