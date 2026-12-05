
import Tree from '../parser/Tree.ts';

import type {
  ProgramNode,
  StatementNode,
  ExpressionNode,
  ComparisonNode,
  ComparisonOperator,
} from './AST.ts';


/* ==========================================
   Utilities
========================================== */

function fail(message: string): never {
  throw new Error(`TreeToAST: ${message}`);
}

function expectChildren(tree: Tree, count?: number): Tree[] {
  if (!Array.isArray(tree.children)) {
    return fail(`Invalid tree node: ${tree.node}`);
  }

  if (
    count !== undefined &&
    tree.children.length !== count
  ) {
    return fail(
      `${tree.node}: expected ${count} children, received ${tree.children.length}`
    );
  }

  return tree.children;
}

function isToken(tree: Tree, type: string): boolean {
  return tree.node.startsWith(`${type}(`);
}

function tokenType(tree: Tree): string {
  const index = tree.node.indexOf('(');

  if (index === -1 || !tree.node.endsWith(')')) {
    return fail(`Invalid terminal: ${tree.node}`);
  }

  return tree.node.slice(0, index);
}

function tokenValue(tree: Tree, expected: string): string {
  if (tokenType(tree) !== expected) {
    return fail(
      `Expected ${expected}, received ${tree.node}`
    );
  }

  return tree.node.slice(
    tree.node.indexOf('(') + 1,
    -1
  );
}

function parseNumber(tree: Tree): ExpressionNode {
  const raw = tokenValue(tree, 'NUM');
  const value = Number(raw);

  if (!Number.isFinite(value)) {
    return fail(`Invalid number: ${raw}`);
  }

  return {
    kind: 'NumberLiteral',
    value,
    raw,
  };
}

function parseIdentifier(tree: Tree): string {
  return tokenValue(tree, 'ID');
}


/* ==========================================
   Program
========================================== */

export default function treeToAST(tree: Tree): ProgramNode {
  if (tree.node !== 'START') {
    return fail(`Expected START, received ${tree.node}`);
  }

  const children = expectChildren(tree);

  // START -> STATEMENT EOF
  if (children.length === 2) {
    tokenValue(children[1], 'EOF');
  } else if (children.length !== 1) {
    return fail('Invalid START production');
  }

  const statement = convertStatement(children[0]);

  return {
    kind: 'Program',
    body: [statement],
  };
}


/* ==========================================
   Statements
========================================== */

function convertStatement(tree: Tree): StatementNode {
  if (tree.node !== 'STATEMENT') {
    return fail(`Expected STATEMENT, received ${tree.node}`);
  }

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

    case 'CONDITION': {
      const condition = convertCondition(child);

      // The existing SemanticAnalyzer and Evaluator use
      // the property name "condition".
      return {
        kind: 'ConditionStatement',
        condition,
      } as StatementNode;
    }

    default:
      return fail(`Unsupported statement: ${child.node}`);
  }
}


/* ==========================================
   Assignment
========================================== */

function convertAssignment(tree: Tree): StatementNode {
  const children = expectChildren(tree, 3);

  return {
    kind: 'VariableAssignment',
    name: parseIdentifier(children[0]),
    value: convertExpression(children[2]),
  };
}


/* ==========================================
   Function definitions
========================================== */

function convertFunctionDefinition(
  tree: Tree
): StatementNode {
  const children = expectChildren(tree);

  if (children.length === 5) {
    return {
      kind: 'FunctionDefinition',
      name: parseIdentifier(children[0]),
      parameters: [],
      body: convertExpression(children[4]),
    };
  }

  if (children.length === 6) {
    return {
      kind: 'FunctionDefinition',
      name: parseIdentifier(children[0]),
      parameters: convertParameterList(children[2]),
      body: convertExpression(children[5]),
    };
  }

  return fail('Invalid function definition');
}

function convertParameterList(tree: Tree): string[] {
  if (tree.node !== 'PARAMETER_LIST') {
    return fail('Expected PARAMETER_LIST');
  }

  const children = expectChildren(tree);

  if (children.length === 1) {
    return [parseIdentifier(children[0])];
  }

  if (children.length === 3) {
    return [
      parseIdentifier(children[0]),
      ...convertParameterList(children[2]),
    ];
  }

  return fail('Invalid parameter list');
}


/* ==========================================
   Conditions
========================================== */

function convertCondition(tree: Tree): ComparisonNode {
  if (tree.node !== 'CONDITION') {
    return fail('Expected CONDITION');
  }

  const children = expectChildren(tree);

  if (children.length !== 3) {
    return fail('Invalid condition');
  }

  if (isToken(children[0], 'LPAREN')) {
    return convertCondition(children[1]);
  }

  const operators: Record<string, ComparisonOperator> = {
    EQUALS: '=',
    NOT_EQUALS: '!=',
    LESS_THAN: '<',
    GREATER_THAN: '>',
    LESS_EQUAL: '<=',
    GREATER_EQUAL: '>=',
  };

  const operator = operators[tokenType(children[1])];

  if (!operator) {
    return fail(`Unknown comparison operator: ${children[1].node}`);
  }

  return {
    kind: 'Comparison',
    operator,
    left: convertExpression(children[0]),
    right: convertExpression(children[2]),
  };
}


/* ==========================================
   Expression
========================================== */

function convertExpression(tree: Tree): ExpressionNode {
  if (tree.node !== 'EXPRESSION') {
    return fail(`Expected EXPRESSION, received ${tree.node}`);
  }

  const [child] = expectChildren(tree, 1);

  return convertAdditive(child);
}


/* ==========================================
   Addition and subtraction
========================================== */

function convertAdditive(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 1) {
    return convertMultiplicative(children[0]);
  }

  if (children.length === 3) {
    const operator = tokenType(children[1]) === 'PLUS'
      ? '+'
      : '-';

    return {
      kind: 'BinaryExpression',
      operator,
      left: convertAdditive(children[0]),
      right: convertMultiplicative(children[2]),
    };
  }

  return fail('Invalid ADDITIVE expression');
}


/* ==========================================
   Multiplication, division and modulo
========================================== */

function convertMultiplicative(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 1) {
    return convertUnary(children[0]);
  }

  if (children.length === 3) {
    const operators: Record<string, '*' | '/' | '%'> = {
      MULTIPLY: '*',
      DIVIDE: '/',
      MODULO: '%',
    };

    const operator = operators[tokenType(children[1])];

    if (!operator) {
      return fail('Invalid multiplicative operator');
    }

    return {
      kind: 'BinaryExpression',
      operator,
      left: convertMultiplicative(children[0]),
      right: convertUnary(children[2]),
    };
  }

  return fail('Invalid MULTIPLICATIVE expression');
}


/* ==========================================
   Unary expressions
========================================== */

function convertUnary(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 1) {
    return convertPower(children[0]);
  }

  if (children.length === 2) {
    const operator = tokenType(children[0]) === 'PLUS'
      ? '+'
      : '-';

    return {
      kind: 'UnaryExpression',
      operator,
      operand: convertUnary(children[1]),
    };
  }

  return fail('Invalid UNARY expression');
}


/* ==========================================
   Power
========================================== */

function convertPower(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 1) {
    return convertPostfix(children[0]);
  }

  if (children.length === 3) {
    return {
      kind: 'BinaryExpression',
      operator: '^',
      left: convertPostfix(children[0]),
      right: convertUnary(children[2]),
    };
  }

  return fail('Invalid POWER expression');
}


/* ==========================================
   Postfix expressions
========================================== */

function convertPostfix(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 1) {
    return convertPrimary(children[0]);
  }

  if (children.length === 2) {
    return {
      kind: 'Factorial',
      operand: convertPostfix(children[0]),
    };
  }

  if (children.length === 4) {
    return {
      kind: 'IndexExpression',
      object: convertPostfix(children[0]),
      index: convertExpression(children[2]),
    };
  }

  return fail('Invalid POSTFIX expression');
}


/* ==========================================
   Primary expressions
========================================== */

function convertPrimary(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  // PRIMARY -> LPAREN EXPRESSION RPAREN
  if (
    children.length === 3 &&
    isToken(children[0], 'LPAREN') &&
    isToken(children[2], 'RPAREN')
  ) {
    return convertExpression(children[1]);
  }

  if (children.length !== 1) {
    return fail('Invalid PRIMARY expression');
  }

  const child = children[0];

  if (isToken(child, 'NUM')) {
    return parseNumber(child);
  }

  if (isToken(child, 'ID')) {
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

    case 'SUMMATION':
      return convertSummation(child);

    case 'FINITE_PRODUCT':
      return convertFiniteProduct(child);

    default:
      return fail(`Unknown PRIMARY expression: ${child.node}`);
  }
}


/* ==========================================
   Function calls
========================================== */

function convertFunctionCall(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  let name: string;
  let args: ExpressionNode[];

  if (children.length === 3) {
    name = parseIdentifier(children[0]);
    args = [];
  } else if (children.length === 4) {
    name = parseIdentifier(children[0]);
    args = convertArgumentList(children[2]);
  } else {
    return fail('Invalid FUNCTION_CALL');
  }

  // IMPORTANT:
  // The Evaluator and SemanticAnalyzer expect "name",
  // not "callee".
  return {
    kind: 'FunctionCall',
    name,
    arguments: args,
  } as ExpressionNode;
}

function convertArgumentList(tree: Tree): ExpressionNode[] {
  if (tree.node !== 'ARGUMENT_LIST') {
    return fail('Expected ARGUMENT_LIST');
  }

  const children = expectChildren(tree);

  if (children.length === 1) {
    return [convertExpression(children[0])];
  }

  if (children.length === 3) {
    return [
      convertExpression(children[0]),
      ...convertArgumentList(children[2]),
    ];
  }

  return fail('Invalid ARGUMENT_LIST');
}


/* ==========================================
   Differentiation
========================================== */

function convertDifferentiation(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 6) {
    return {
      kind: 'Derivative',
      expression: convertExpression(children[2]),
      variable: parseIdentifier(children[4]),
      order: 1,
    };
  }

  if (children.length === 8) {
    const order = Number(tokenValue(children[6], 'NUM'));

    if (!Number.isInteger(order) || order < 1) {
      return fail('Invalid derivative order');
    }

    return {
      kind: 'Derivative',
      expression: convertExpression(children[2]),
      variable: parseIdentifier(children[4]),
      order,
    };
  }

  return fail('Invalid DIFFERENTIATION');
}


/* ==========================================
   Integration
========================================== */

function convertIntegration(tree: Tree): ExpressionNode {
  const children = expectChildren(tree);

  if (children.length === 6) {
    return {
      kind: 'IndefiniteIntegral',
      expression: convertExpression(children[2]),
      variable: parseIdentifier(children[4]),
    };
  }

  if (children.length === 10) {
    return {
      kind: 'DefiniteIntegral',
      expression: convertExpression(children[2]),
      variable: parseIdentifier(children[4]),
      lowerBound: convertExpression(children[6]),
      upperBound: convertExpression(children[8]),
    };
  }

  return fail('Invalid INTEGRATION');
}


/* ==========================================
   Finite summation
========================================== */

function convertSummation(tree: Tree): ExpressionNode {
  const children = expectChildren(tree, 10);

  return {
    kind: 'SummationExpression',
    expression: convertExpression(children[2]),
    variable: parseIdentifier(children[4]),
    lowerBound: convertExpression(children[6]),
    upperBound: convertExpression(children[8]),
  };
}


/* ==========================================
   Finite product
========================================== */

function convertFiniteProduct(tree: Tree): ExpressionNode {
  const children = expectChildren(tree, 10);

  return {
    kind: 'FiniteProductExpression',
    expression: convertExpression(children[2]),
    variable: parseIdentifier(children[4]),
    lowerBound: convertExpression(children[6]),
    upperBound: convertExpression(children[8]),
  };
}
