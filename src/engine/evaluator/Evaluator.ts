import type {
  ProgramNode,
  StatementNode,
  ExpressionNode,
  ComparisonNode,
} from '../compiler/AST.ts';

import Workspace from '../environment/Workspace.ts';
import FunctionValue from './FunctionValue.ts';

import {
  getBuiltin,
  BUILTIN_CONSTANTS,
} from './Builtins.ts';


export type EvaluationValue = number | boolean | undefined;

export interface EvaluationDiagnostic {
  code: string;
  message: string;
}

export interface EvaluationResult {
  success: boolean;
  value?: EvaluationValue;
  values: EvaluationValue[];
  error?: EvaluationDiagnostic;
}


export class EvaluationError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'EvaluationError';
    this.code = code;
  }
}


export default class Evaluator {

  private workspace: Workspace;

  private resolvingVariables = new Set<string>();

  private functionDepth = 0;

  private readonly MAX_FUNCTION_DEPTH = 100;
  private readonly MAX_FACTORIAL = 170;
  private readonly MAX_DERIVATIVE_ORDER = 4;
  private readonly MAX_BOUNDED_ITERATIONS = 10000;


  constructor(workspace: Workspace) {
    this.workspace = workspace;
  }


  // ==========================================
  // Program evaluation
  // ==========================================

  evaluate(program: ProgramNode): EvaluationResult {
    const values: EvaluationValue[] = [];

    try {
      for (const statement of program.body) {
        const value = this.evaluateStatement(statement);
        values.push(value);
      }

      return {
        success: true,
        value: values[values.length - 1],
        values,
      };

    } catch (error) {
      const codedError = error as { code?: unknown };

      return {
        success: false,
        values,
        error: {
          code:
            error instanceof EvaluationError
              ? error.code
              : typeof codedError?.code === 'string'
                ? codedError.code
                : 'UNKNOWN_EVALUATION_ERROR',

          message: error instanceof Error
            ? error.message
            : 'An unknown evaluation error occurred.',
        },
      };
    }
  }


  // ==========================================
  // Statement evaluation
  // ==========================================

  private evaluateStatement(
    statement: StatementNode
  ): EvaluationValue {

    switch (statement.kind) {

      case 'ExpressionStatement':
        return this.evaluateExpression(statement.expression);


      case 'VariableAssignment': {
        const existing = this.workspace.getSymbol(statement.name);

        if (existing?.builtin) {
          throw new EvaluationError(
            'RESERVED_IDENTIFIER',
            `Cannot assign to reserved identifier '${statement.name}'.`
          );
        }

        const value = this.evaluateExpression(statement.value);

        this.workspace.symbolTable.defineVariable(
          statement.name,
          value
        );

        this.workspace.parameterStore.delete(statement.name);

        return value;
      }


      case 'FunctionDefinition': {
        const existing = this.workspace.getSymbol(statement.name);

        if (existing?.builtin) {
          throw new EvaluationError(
            'RESERVED_IDENTIFIER',
            `Cannot redefine built-in function '${statement.name}'.`
          );
        }

        this.workspace.symbolTable.defineFunction(statement);

        return undefined;
      }


      case 'ConditionStatement': {
        const condition = statement.condition ?? statement.comparison;

        if (!condition) {
          throw new EvaluationError(
            'INVALID_CONDITION',
            'Condition statement has no comparison node.'
          );
        }

        return this.evaluateComparison(condition);
      }
    }
  }


  // ==========================================
  // Expression evaluation
  // ==========================================

  evaluateExpression(
    node: ExpressionNode,
    localScope: ReadonlyMap<string, number> = new Map()
  ): number {

    let result: number;

    switch (node.kind) {

      case 'NumberLiteral':
        result = node.value;
        break;


      case 'Identifier':
        result = this.resolveIdentifier(node.name, localScope);
        break;


      case 'UnaryExpression': {
        const operand = this.evaluateExpression(
          node.operand,
          localScope
        );

        result = node.operator === '-'
          ? -operand
          : operand;

        break;
      }


      case 'BinaryExpression': {
        const left = this.evaluateExpression(node.left, localScope);
        const right = this.evaluateExpression(node.right, localScope);

        switch (node.operator) {
          case '+':
            result = left + right;
            break;

          case '-':
            result = left - right;
            break;

          case '*':
            result = left * right;
            break;

          case '/':
            if (right === 0) {
              throw new EvaluationError(
                'DIVISION_BY_ZERO',
                'Division by zero is undefined.'
              );
            }

            result = left / right;
            break;

          case '%':
            if (right === 0) {
              throw new EvaluationError(
                'MODULO_BY_ZERO',
                'Modulo by zero is undefined.'
              );
            }

            result = left % right;
            break;

          case '^':
            result = Math.pow(left, right);
            break;
        }

        break;
      }


      case 'FunctionCall':
        result = this.evaluateFunctionCall(node, localScope);
        break;


      case 'Factorial': {
        const operand = this.evaluateExpression(
          node.operand,
          localScope
        );

        if (
          !Number.isInteger(operand) ||
          operand < 0 ||
          operand > this.MAX_FACTORIAL
        ) {
          throw new EvaluationError(
            'INVALID_FACTORIAL',
            `Factorial requires an integer between 0 and ${this.MAX_FACTORIAL}.`
          );
        }

        result = 1;

        for (let i = 2; i <= operand; i++) {
          result *= i;
        }

        break;
      }


      case 'IndexExpression':
        throw new EvaluationError(
          'UNSUPPORTED_INDEXING',
          'Indexing is not yet supported by the numerical evaluator.'
        );


      case 'SummationExpression':
        result = this.evaluateBoundedOperator(
          node.expression,
          node.variable,
          node.lowerBound,
          node.upperBound,
          localScope,
          'sum'
        );
        break;


      case 'FiniteProductExpression':
        result = this.evaluateBoundedOperator(
          node.expression,
          node.variable,
          node.lowerBound,
          node.upperBound,
          localScope,
          'product'
        );
        break;


      case 'Derivative':
        result = this.evaluateDerivative(node, localScope);
        break;


      case 'DefiniteIntegral':
        result = this.evaluateIntegral(
          node.expression,
          node.variable,
          this.evaluateExpression(node.lowerBound, localScope),
          this.evaluateExpression(node.upperBound, localScope),
          localScope
        );
        break;


      case 'IndefiniteIntegral': {
        const variableValue = this.resolveIdentifier(
          node.variable,
          localScope
        );

        result = this.evaluateIntegral(
          node.expression,
          node.variable,
          0,
          variableValue,
          localScope
        );

        break;
      }

      default:
        throw new EvaluationError(
          'UNSUPPORTED_EXPRESSION',
          `Unsupported expression node.`
        );
    }

    return this.assertFinite(result);
  }


  // ==========================================
  // Bounded summation and finite product
  // ==========================================

  private evaluateBoundedOperator(
    expression: ExpressionNode,
    variable: string,
    lowerBound: ExpressionNode,
    upperBound: ExpressionNode,
    localScope: ReadonlyMap<string, number>,
    operation: 'sum' | 'product'
  ): number {

    // Evaluate bounds in the surrounding scope.
    // The index variable is not yet bound here.
    const lower = this.evaluateExpression(
      lowerBound,
      localScope
    );

    const upper = this.evaluateExpression(
      upperBound,
      localScope
    );

    // Bounds must be safe integers because the operator
    // advances through integer index values.
    if (
      !Number.isSafeInteger(lower) ||
      !Number.isSafeInteger(upper)
    ) {
      throw new EvaluationError(
        'INVALID_BOUNDED_OPERATOR_BOUNDS',
        `${operation === 'sum' ? 'Summation' : 'Product'} bounds must be finite safe integers.`
      );
    }

    // Mathematical identities for empty ranges.
    if (upper < lower) {
      return operation === 'sum' ? 0 : 1;
    }

    const iterations = upper - lower + 1;

    if (
      !Number.isSafeInteger(iterations) ||
      iterations > this.MAX_BOUNDED_ITERATIONS
    ) {
      throw new EvaluationError(
        'MAX_BOUNDED_ITERATIONS',
        `A bounded ${operation} cannot exceed ${this.MAX_BOUNDED_ITERATIONS} iterations.`
      );
    }

    // Sum identity: 0
    // Product identity: 1
    let result = operation === 'sum' ? 0 : 1;

    for (let i = 0; i < iterations; i++) {
      const indexValue = lower + i;

      // Every iteration receives its own local scope.
      // This keeps the index variable from modifying global
      // parameters and allows nested sums and products.
      const iterationScope = new Map(localScope);

      iterationScope.set(variable, indexValue);

      const term = this.evaluateExpression(
        expression,
        iterationScope
      );

      if (operation === 'sum') {
        result += term;
      } else {
        result *= term;
      }

      result = this.assertFinite(result);
    }

    return result;
  }


  // ==========================================
  // Identifier resolution
  // ==========================================

  private resolveIdentifier(
    name: string,
    localScope: ReadonlyMap<string, number>
  ): number {

    // Local variables take precedence over global symbols.
    // This is essential for summation/product index variables.
    if (localScope.has(name)) {
      return localScope.get(name)!;
    }

    const builtinConstant = BUILTIN_CONSTANTS.get(name);

    if (builtinConstant) {
      return builtinConstant.value;
    }

    const symbol = this.workspace.getSymbol(name);

    if (!symbol) {
      throw new EvaluationError(
        'UNDEFINED_IDENTIFIER',
        `Identifier '${name}' is not defined.`
      );
    }

    if (symbol.kind === 'parameter') {
      const value = this.workspace.getParameterValue(name);

      if (value !== undefined) {
        return value;
      }

      if (symbol.defaultValue !== undefined) {
        return symbol.defaultValue;
      }

      throw new EvaluationError(
        'UNDEFINED_PARAMETER',
        `Parameter '${name}' has no value.`
      );
    }

    if (symbol.kind === 'variable') {
      if (this.resolvingVariables.has(name)) {
        throw new EvaluationError(
          'CIRCULAR_REFERENCE',
          `Circular variable definition detected for '${name}'.`
        );
      }

      if (symbol.value === undefined) {
        throw new EvaluationError(
          'UNDEFINED_VARIABLE',
          `Variable '${name}' has no assigned value.`
        );
      }

      if (typeof symbol.value === 'number') {
        return symbol.value;
      }

      this.resolvingVariables.add(name);

      try {
        return this.evaluateExpression(
          symbol.value,
          localScope
        );
      } finally {
        this.resolvingVariables.delete(name);
      }
    }

    if (
      symbol.kind === 'constant' &&
      typeof symbol.value === 'number'
    ) {
      return symbol.value;
    }

    if (symbol.kind === 'independent') {
      throw new EvaluationError(
        'UNBOUND_INDEPENDENT_VARIABLE',
        `Independent variable '${name}' requires a numerical value.`
      );
    }

    if (symbol.kind === 'function') {
      throw new EvaluationError(
        'FUNCTION_REQUIRES_CALL',
        `Function '${name}' must be called with parentheses.`
      );
    }

    throw new EvaluationError(
      'INVALID_IDENTIFIER',
      `Cannot evaluate identifier '${name}'.`
    );
  }


  // ==========================================
  // Function calls
  // ==========================================

  private evaluateFunctionCall(
    node: Extract<ExpressionNode, { kind: 'FunctionCall' }>,
    localScope: ReadonlyMap<string, number>
  ): number {

    const args = node.arguments.map(argument =>
      this.evaluateExpression(argument, localScope)
    );

    const builtin = getBuiltin(node.name);

    if (builtin) {
      return builtin.evaluate(args);
    }

    const symbol = this.workspace.getSymbol(node.name);

    if (
      !symbol ||
      symbol.kind !== 'function' ||
      !symbol.definition
    ) {
      throw new EvaluationError(
        'UNDEFINED_FUNCTION',
        `Function '${node.name}' is not defined.`
      );
    }

    if (this.functionDepth >= this.MAX_FUNCTION_DEPTH) {
      throw new EvaluationError(
        'MAX_RECURSION_DEPTH',
        `Maximum recursion depth exceeded while calling '${node.name}'.`
      );
    }

    const fn = new FunctionValue(symbol.definition);

    this.functionDepth++;

    try {
      const result = fn.invoke(
        args,
        (expression, scope) =>
          this.evaluateExpression(expression, scope)
      );

      return this.assertFinite(result);

    } finally {
      this.functionDepth--;
    }
  }


  // ==========================================
  // Comparisons
  // ==========================================

  evaluateComparison(
    node: ComparisonNode,
    localScope: ReadonlyMap<string, number> = new Map()
  ): boolean {

    const left = this.evaluateExpression(node.left, localScope);
    const right = this.evaluateExpression(node.right, localScope);

    switch (node.operator) {
      case '=':
        return left === right;

      case '!=':
        return left !== right;

      case '<':
        return left < right;

      case '>':
        return left > right;

      case '<=':
        return left <= right;

      case '>=':
        return left >= right;
    }
  }


  // ==========================================
  // Numerical differentiation
  // ==========================================

  private evaluateDerivative(
    node: Extract<ExpressionNode, { kind: 'Derivative' }>,
    localScope: ReadonlyMap<string, number>
  ): number {

    const order = node.order;

    if (
      !Number.isInteger(order) ||
      order < 1 ||
      order > this.MAX_DERIVATIVE_ORDER
    ) {
      throw new EvaluationError(
        'INVALID_DERIVATIVE_ORDER',
        `Numerical differentiation supports orders 1 to ${this.MAX_DERIVATIVE_ORDER}.`
      );
    }

    const x = this.resolveIdentifier(node.variable, localScope);
    const h = 1e-3 * Math.max(1, Math.abs(x));

    const evaluateAt = (value: number) => {
      const scope = new Map(localScope);
      scope.set(node.variable, value);

      return this.evaluateExpression(node.expression, scope);
    };

    let result = 0;

    for (let k = 0; k <= order; k++) {
      const coefficient =
        Math.pow(-1, order - k) *
        this.binomial(order, k);

      const position = x + (k - order / 2) * h;

      result += coefficient * evaluateAt(position);
    }

    result /= Math.pow(h, order);

    return this.assertFinite(result);
  }


  // ==========================================
  // Numerical integration
  // ==========================================

  private evaluateIntegral(
    expression: ExpressionNode,
    variable: string,
    lower: number,
    upper: number,
    localScope: ReadonlyMap<string, number>
  ): number {

    if (!Number.isFinite(lower) || !Number.isFinite(upper)) {
      throw new EvaluationError(
        'INVALID_INTEGRAL_BOUNDS',
        'Integration bounds must be finite numbers.'
      );
    }

    if (lower === upper) {
      return 0;
    }

    const intervals = 256;
    const h = (upper - lower) / intervals;

    const evaluateAt = (x: number) => {
      const scope = new Map(localScope);
      scope.set(variable, x);

      return this.evaluateExpression(expression, scope);
    };

    let sum = evaluateAt(lower) + evaluateAt(upper);

    for (let i = 1; i < intervals; i++) {
      const x = lower + i * h;

      sum += (i % 2 === 0 ? 2 : 4) * evaluateAt(x);
    }

    return this.assertFinite((h / 3) * sum);
  }


  // ==========================================
  // Numerical utilities
  // ==========================================

  private binomial(n: number, k: number): number {
    let result = 1;

    for (let i = 1; i <= k; i++) {
      result *= (n - i + 1) / i;
    }

    return result;
  }


  private assertFinite(value: number): number {
    if (!Number.isFinite(value)) {
      throw new EvaluationError(
        'NON_FINITE_RESULT',
        'The expression produced a non-finite numerical result.'
      );
    }

    return value;
  }


  // ==========================================
  // Direct expression evaluation
  // ==========================================

  evaluateAt(
    expression: ExpressionNode,
    variable: string,
    value: number
  ): number {

    if (!Number.isFinite(value)) {
      throw new EvaluationError(
        'INVALID_INPUT',
        'The evaluation point must be a finite number.'
      );
    }

    return this.evaluateExpression(
      expression,
      new Map([[variable, value]])
    );
  }
}
