

import Tree from '../parser/Tree.ts';

import {
  ProgramNode,
  StatementNode,
  ExpressionNode,
  NumberLiteralNode,
  IdentifierNode,
  UnaryExpressionNode,
  BinaryExpressionNode,
  ComparisonNode,
  FunctionCallNode,
  FactorialNode,
  IndexExpressionNode,
  DerivativeNode,
  IndefiniteIntegralNode,
  DefiniteIntegralNode,
  FunctionDefinitionNode,
  VariableAssignmentNode,
  ExpressionStatementNode,
  ConditionStatementNode,
  UnaryOperator,
  BinaryOperator,
  ComparisonOperator,
} from './AST.ts';


export class TreeToASTError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TreeToASTError';
  }
}


function expectNode(tree: Tree, expected: string): void {
  if (tree.node !== expected) {
    throw new TreeToASTError(
      `Expected ${expected}, received ${tree.node}`
    );
  }
}


function expectChildren(tree: Tree, count: number): Tree[] {
  if (tree.children.length !== count) {
    throw new TreeToASTError(
      `${tree.node}: expected ${count} children, received ${tree.children.length}`
    );
  }

  return tree.children;
}


function terminalType(tree: Tree): string {
  const separator = tree.node.indexOf('(');

  if (separator === -1 || !tree.node.endsWith(')')) {
    throw new TreeToASTError(
      `Expected terminal node, received ${tree.node}`
    );
  }

  return tree.node.slice(0, separator);
}


function terminalValue(tree: Tree, expectedType: string): string {
  const type = terminalType(tree);

  if (type !== expectedType) {
    throw new TreeToASTError(
      `Expected terminal ${expectedType}, received ${type}`
    );
  }

  const separator = tree.node.indexOf('(');

  return tree.node.slice(separator + 1, -1);
}


function isTerminal(tree: Tree, type: string): boolean {
  return tree.node.startsWith(`${type}(`);
}


function parseNumber(tree: Tree): NumberLiteralNode {
  const raw = terminalValue(tree, 'NUM');
  const value = Number(raw);

  if (!Number.isFinite(value)) {
    throw new TreeToASTError(
      `Invalid numeric literal: ${raw}`
    );
  }

  return {
    kind: 'NumberLiteral',
    value,
    raw,
  };
}


function parseIdentifier(tree: Tree): string {
  return terminalValue(tree, 'ID');
}


function parseUnaryOperator(tree: Tree): UnaryOperator {
  const type = terminalType(tree);

  switch (type) {
    case 'PLUS':
      return '+';

    case 'MINUS':
      return '-';

    default:
      throw new TreeToASTError(
        `Unknown unary operator: ${type}`
      );
  }
}


function parseBinaryOperator(tree: Tree): BinaryOperator {
  const type = terminalType(tree);

  switch (type) {
    case 'PLUS':
      return '+';

    case 'MINUS':
      return '-';

    case 'MULTIPLY':
      return '*';

    case 'DIVIDE':
      return '/';

    case 'MODULO':
      return '%';

    case 'POWER':
      return '^';

    default:
      throw new TreeToASTError(
        `Unknown binary operator: ${type}`
      );
  }
}


function parseComparisonOperator(tree: Tree): ComparisonOperator {
  const type = terminalType(tree);

  switch (type) {
    case 'EQUALS':
      return '=';

    case 'NOT_EQUALS':
      return '!=';

    case 'LESS_THAN':
      return '<';

    case 'GREATER_THAN':
      return '>';

    case 'LESS_EQUAL':
      return '<=';

    case 'GREATER_EQUAL':
      return '>=';

    default:
      throw new TreeToASTError(
        `Unknown comparison operator: ${type}`
      );
  }
}


// ==========================================
// Statements
// ==========================================

function convertStatement(tree: Tree): StatementNode {
  expectNode(tree, 'STATEMENT');

  const [child] = expectChildren(tree, 1);

  switch (child.node) {
    case 'EXPRESSION':
      return {
        kind: 'ExpressionStatement',
        expression: convertExpression(child),
      };

    case 'ASSIGNMENT':
      return convertAssignment(child);

    case 'FUNCTION_DEFINITION':
      return convertFunctionDefinition(child);

    case 'CONDITION':
      return {
        kind: 'ConditionStatement',
        condition: convertCondition(child),
      };

    default:
      throw new TreeToASTError(
        `Unknown statement type: ${child.node}`
      );
  }
}


function convertAssignment(tree: Tree): VariableAssignmentNode {
  expectNode(tree, 'ASSIGNMENT');

  const [id, assign, expression] = expectChildren(tree, 3);

  terminalValue(assign, 'ASSIGN');

  return {
    kind: 'VariableAssignment',
    name: parseIdentifier(id),
    value: convertExpression(expression),
  };
}


function convertFunctionDefinition(tree: Tree): FunctionDefinitionNode {
  expectNode(tree, 'FUNCTION_DEFINITION');

  const children = tree.children;

  if (children.length === 5) {
    const [id, , , assign, expression] = children;

    terminalValue(assign, 'ASSIGN');

    return {
      kind: 'FunctionDefinition',
      name: parseIdentifier(id),
      parameters: [],
      body: convertExpression(expression),
    };
  }

  if (children.length === 6) {
    const [id, , parameters, , assign, expression] = children;

    terminalValue(assign, 'ASSIGN');

    return {
      kind: 'FunctionDefinition',
      name: parseIdentifier(id),
      parameters: convertParameterList(parameters),
      body: convertExpression(expression),
    };
  }

  throw new TreeToASTError(
    `Invalid FUNCTION_DEFINITION: ${children.length} children`
  );
}


function convertParameterList(tree: Tree): string[] {
  expectNode(tree, 'PARAMETER_LIST');

  if (tree.children.length === 1) {
    return [
      parseIdentifier(tree.children[0]),
    ];
  }

  if (tree.children.length === 3) {
    const [id, , remaining] = tree.children;

    return [
      parseIdentifier(id),
      ...convertParameterList(remaining),
    ];
  }

  throw new TreeToASTError('Invalid PARAMETER_LIST');
}


// ==========================================
// Conditions
// ==========================================

function convertCondition(tree: Tree): ComparisonNode {
  expectNode(tree, 'CONDITION');

  const children = tree.children;

  if (children.length === 3 && isTerminal(children[0], 'LPAREN')) {
    return convertCondition(children[1]);
  }

  if (children.length !== 3) {
    throw new TreeToASTError('Invalid CONDITION');
  }

  const [left, operator, right] = children;

  return {
    kind: 'Comparison',
    operator: parseComparisonOperator(operator),
    left: convertExpression(left),
    right: convertExpression(right),
  };
}


// ==========================================
// Expressions
// ==========================================

function convertExpression(tree: Tree): ExpressionNode {
  expectNode(tree, 'EXPRESSION');

  const [additive] = expectChildren(tree, 1);

  return convertAdditive(additive);
}


// ==========================================
// Addition and subtraction
// ==========================================

function convertAdditive(tree: Tree): ExpressionNode {
  expectNode(tree, 'ADDITIVE');

  const children = tree.children;

  if (children.length === 1) {
    return convertMultiplicative(children[0]);
  }

  if (children.length === 3) {
    const [left, operator, right] = children;

    const node: BinaryExpressionNode = {
      kind: 'BinaryExpression',
      operator: parseBinaryOperator(operator),
      left: convertAdditive(left),
      right: convertMultiplicative(right),
    };

    return node;
  }

  throw new TreeToASTError('Invalid ADDITIVE');
}


// ==========================================
// Multiplication, division and modulo
// ==========================================

function convertMultiplicative(tree: Tree): ExpressionNode {
  expectNode(tree, 'MULTIPLICATIVE');

  const children = tree.children;

  if (children.length === 1) {
    return convertUnary(children[0]);
  }

  if (children.length === 3) {
    const [left, operator, right] = children;

    const node: BinaryExpressionNode = {
      kind: 'BinaryExpression',
      operator: parseBinaryOperator(operator),
      left: convertMultiplicative(left),
      right: convertUnary(right),
    };

    return node;
  }

  throw new TreeToASTError('Invalid MULTIPLICATIVE');
}


// ==========================================
// Unary operators
// ==========================================

function convertUnary(tree: Tree): ExpressionNode {
  expectNode(tree, 'UNARY');

  const children = tree.children;

  if (children.length === 1) {
    return convertPower(children[0]);
  }

  if (children.length === 2) {
    const [operator, operand] = children;

    const node: UnaryExpressionNode = {
      kind: 'UnaryExpression',
      operator: parseUnaryOperator(operator),
      operand: convertUnary(operand),
    };

    return node;
  }

  throw new TreeToASTError('Invalid UNARY');
}


// ==========================================
// Exponentiation
// ==========================================

function convertPower(tree: Tree): ExpressionNode {
  expectNode(tree, 'POWER');

  const children = tree.children;

  if (children.length === 1) {
    return convertPostfix(children[0]);
  }

  if (children.length === 3) {
    const [left, , right] = children;

    const node: BinaryExpressionNode = {
      kind: 'BinaryExpression',
      operator: '^',
      left: convertPostfix(left),
      right: convertUnary(right),
    };

    return node;
  }

  throw new TreeToASTError('Invalid POWER');
}


// ==========================================
// Postfix operators
// ==========================================

function convertPostfix(tree: Tree): ExpressionNode {
  expectNode(tree, 'POSTFIX');

  const children = tree.children;

  if (children.length === 1) {
    return convertPrimary(children[0]);
  }

  if (children.length === 2) {
    const [operand] = children;

    return {
      kind: 'Factorial',
      operand: convertPostfix(operand),
    };
  }

  if (children.length === 4) {
    const [object, , index] = children;

    return {
      kind: 'IndexExpression',
      object: convertPostfix(object),
      index: convertExpression(index),
    };
  }

  throw new TreeToASTError('Invalid POSTFIX');
}


// ==========================================
// Primary expressions
// ==========================================

function convertPrimary(tree: Tree): ExpressionNode {
  expectNode(tree, 'PRIMARY');

  const [child] = expectChildren(tree, 1);

  if (child.node.startsWith('NUM(')) {
    return parseNumber(child);
  }

  if (child.node.startsWith('ID(')) {
    return {
      kind: 'Identifier',
      name: parseIdentifier(child),
    };
  }

  switch (child.node) {
    case 'FUNCTION_CALL':
      return convertFunctionCall(child);

    case 'DIFFERENTIATION':
      return convertDifferentiation(child);

    case 'INTEGRATION':
      return convertIntegration(child);

    case 'EXPRESSION':
      return convertExpression(child);

    default:
      throw new TreeToASTError(
        `Unknown PRIMARY expression: ${child.node}`
      );
  }
}


// ==========================================
// Function calls
// ==========================================

function convertFunctionCall(tree: Tree): FunctionCallNode {
  expectNode(tree, 'FUNCTION_CALL');

  const children = tree.children;

  if (children.length === 3) {
    const [id] = children;

    return {
      kind: 'FunctionCall',
      name: parseIdentifier(id),
      arguments: [],
    };
  }

  if (children.length === 4) {
    const [id, , argumentsTree] = children;

    return {
      kind: 'FunctionCall',
      name: parseIdentifier(id),
      arguments: convertArgumentList(argumentsTree),
    };
  }

  throw new TreeToASTError('Invalid FUNCTION_CALL');
}


function convertArgumentList(tree: Tree): ExpressionNode[] {
  expectNode(tree, 'ARGUMENT_LIST');

  const children = tree.children;

  if (children.length === 1) {
    return [
      convertExpression(children[0]),
    ];
  }

  if (children.length === 3) {
    const [expression, , remaining] = children;

    return [
      convertExpression(expression),
      ...convertArgumentList(remaining),
    ];
  }

  throw new TreeToASTError('Invalid ARGUMENT_LIST');
}


// ==========================================
// Differentiation
// ==========================================

function convertDifferentiation(tree: Tree): DerivativeNode {
  expectNode(tree, 'DIFFERENTIATION');

  const children = tree.children;

  if (children.length === 6) {
    const [, , expression, , variable] = children;

    return {
      kind: 'Derivative',
      expression: convertExpression(expression),
      variable: parseIdentifier(variable),
      order: 1,
    };
  }

  if (children.length === 8) {
    const [, , expression, , variable, , order] = children;

    return {
      kind: 'Derivative',
      expression: convertExpression(expression),
      variable: parseIdentifier(variable),
      order: Number(terminalValue(order, 'NUM')),
    };
  }

  throw new TreeToASTError('Invalid DIFFERENTIATION');
}


// ==========================================
// Integration
// ==========================================

function convertIntegration(
  tree: Tree
): IndefiniteIntegralNode | DefiniteIntegralNode {
  expectNode(tree, 'INTEGRATION');

  const children = tree.children;

  if (children.length === 6) {
    const [, , expression, , variable] = children;

    return {
      kind: 'IndefiniteIntegral',
      expression: convertExpression(expression),
      variable: parseIdentifier(variable),
    };
  }

  if (children.length === 10) {
    const [, , expression, , variable, , lower, , upper] = children;

    return {
      kind: 'DefiniteIntegral',
      expression: convertExpression(expression),
      variable: parseIdentifier(variable),
      lowerBound: convertExpression(lower),
      upperBound: convertExpression(upper),
    };
  }

  throw new TreeToASTError('Invalid INTEGRATION');
}


// ==========================================
// Public converter
// ==========================================

export function treeToAST(tree: Tree): ProgramNode {
  expectNode(tree, 'START');

  const [statement] = tree.children;

  if (!statement || statement.node !== 'STATEMENT') {
    throw new TreeToASTError(
      'START does not contain a valid STATEMENT'
    );
  }

  return {
    kind: 'Program',
    body: [
      convertStatement(statement),
    ],
  };
}

export default treeToAST;
