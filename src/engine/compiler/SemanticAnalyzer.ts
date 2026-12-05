
import type {
  ProgramNode,
  StatementNode,
  ExpressionNode,
  ComparisonNode,
  FunctionDefinitionNode,
  VariableAssignmentNode,
} from './AST.ts';


/* ==========================================
   Symbol information
========================================== */

export type SymbolKind =
  | 'variable'
  | 'function'
  | 'constant'
  | 'independent'
  | 'parameter';


export interface SemanticSymbol {
  kind: SymbolKind;

  parameters?: string[];

  minArgs?: number;

  maxArgs?: number;

  defaultValue?: number;

  builtin?: boolean;

  mutable?: boolean;
}


/* ==========================================
   Diagnostics
========================================== */

export interface SemanticDiagnostic {
  severity: 'error' | 'warning';

  code: string;

  message: string;

  symbol?: string;
}


export interface ParameterInfo {
  name: string;

  defaultValue: number;
}


export interface SemanticResult {
  success: boolean;

  diagnostics: SemanticDiagnostic[];

  parameters: ParameterInfo[];

  symbols: Map<string, SemanticSymbol>;
}


/* ==========================================
   Built-in symbols
========================================== */

const BUILTIN_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};


const BUILTIN_FUNCTIONS: Record<string, [number, number]> = {
  sin: [1, 1],
  cos: [1, 1],
  tan: [1, 1],

  asin: [1, 1],
  acos: [1, 1],
  atan: [1, 1],

  sinh: [1, 1],
  cosh: [1, 1],
  tanh: [1, 1],

  sqrt: [1, 1],
  abs: [1, 1],
  exp: [1, 1],

  ln: [1, 1],
  log: [1, 2],
  log10: [1, 1],

  floor: [1, 1],
  ceil: [1, 1],
  round: [1, 1],

  min: [1, Infinity],
  max: [1, Infinity],

  pow: [2, 2],
};


const RESERVED_KEYWORDS = new Set([
  'diff',
  'integrate',
  'sum',
  'prod',
  'product',
]);

export function isReservedIdentifier(name: string): boolean {
  return (
    name === 'x' ||
    Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, name) ||
    Object.prototype.hasOwnProperty.call(BUILTIN_FUNCTIONS, name) ||
    RESERVED_KEYWORDS.has(name)
  );
}


/* ==========================================
   Semantic analyzer
========================================== */

export default class SemanticAnalyzer {

  private allowImplicitParameters: boolean;


  constructor(options: {
    allowImplicitParameters?: boolean;
  } = {}) {

    this.allowImplicitParameters =
      options.allowImplicitParameters ?? true;

  }


  /* ========================================
     Main entry point
  ======================================== */

  analyze(
    program: ProgramNode,
    existingSymbols: ReadonlyMap<string, SemanticSymbol> = new Map(),
  ): SemanticResult {

    const symbols = new Map<string, SemanticSymbol>(
      existingSymbols
    );

    const diagnostics: SemanticDiagnostic[] = [];

    const parameters = new Map<string, ParameterInfo>();

    this.registerBuiltins(symbols);


    // Pass 1:
    // Register function signatures.
    //
    // This allows functions to reference functions
    // declared later in the program.

    for (const statement of program.body) {

      if (statement.kind === 'FunctionDefinition') {

        this.registerFunction(
          statement,
          symbols,
          diagnostics
        );

      }

    }


    // Pass 2:
    // Analyze statement bodies and expressions.

    for (const statement of program.body) {

      this.analyzeStatement(
        statement,
        symbols,
        diagnostics,
        parameters
      );

    }


    return {
      success: !diagnostics.some(
        diagnostic => diagnostic.severity === 'error'
      ),

      diagnostics,

      parameters: [...parameters.values()],

      symbols,
    };

  }


  /* ========================================
     Register built-in symbols
  ======================================== */

  private registerBuiltins(
    symbols: Map<string, SemanticSymbol>
  ): void {

    for (const name of Object.keys(BUILTIN_CONSTANTS)) {

      if (!symbols.has(name)) {

        symbols.set(name, {
          kind: 'constant',
          builtin: true,
          mutable: false,
        });

      }

    }


    if (!symbols.has('x')) {

      symbols.set('x', {
        kind: 'independent',
        builtin: true,
        mutable: false,
      });

    }


    for (const [name, [minArgs, maxArgs]] of Object.entries(
      BUILTIN_FUNCTIONS
    )) {

      if (!symbols.has(name)) {

        symbols.set(name, {
          kind: 'function',
          minArgs,
          maxArgs,
          builtin: true,
          mutable: false,
        });

      }

    }

  }


  /* ========================================
     Diagnostics helper
  ======================================== */

  private report(
    diagnostics: SemanticDiagnostic[],
    code: string,
    message: string,
    symbol?: string,
  ): void {

    diagnostics.push({
      severity: 'error',
      code,
      message,
      symbol,
    });

  }


  /* ========================================
     Function registration
  ======================================== */

  private registerFunction(
    statement: FunctionDefinitionNode,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
  ): void {

    const { name, parameters } = statement;

    const existing = symbols.get(name);


    if (
      existing?.builtin ||
      existing?.kind === 'constant' ||
      existing?.kind === 'independent'
    ) {

      this.report(
        diagnostics,
        'RESERVED_NAME',
        `Cannot define a function named '${name}'. The name is reserved.`,
        name
      );

      return;

    }


    const seen = new Set<string>();

    for (const parameter of parameters) {

      if (seen.has(parameter)) {

        this.report(
          diagnostics,
          'DUPLICATE_PARAMETER',
          `Parameter '${parameter}' is declared more than once in function '${name}'.`,
          parameter
        );

      }


      if (
        BUILTIN_CONSTANTS[parameter] !== undefined ||
        BUILTIN_FUNCTIONS[parameter] !== undefined
      ) {

        this.report(
          diagnostics,
          'RESERVED_PARAMETER',
          `Parameter '${parameter}' uses a reserved name.`,
          parameter
        );

      }

      seen.add(parameter);

    }


    if (
      existing &&
      existing.kind !== 'function' &&
      existing.kind !== 'parameter'
    ) {

      this.report(
        diagnostics,
        'SYMBOL_REDEFINITION',
        `'${name}' is already defined as a ${existing.kind}.`,
        name
      );

      return;

    }


    symbols.set(name, {
      kind: 'function',
      parameters: [...parameters],
      builtin: false,
      mutable: true,
    });

  }


  /* ========================================
     Statement analysis
  ======================================== */

  private analyzeStatement(
    statement: StatementNode,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    switch (statement.kind) {

      case 'ExpressionStatement':

        this.analyzeExpression(
          statement.expression,
          new Set(),
          symbols,
          diagnostics,
          parameters
        );

        break;


      case 'VariableAssignment':

        this.analyzeAssignment(
          statement,
          symbols,
          diagnostics,
          parameters
        );

        break;


      case 'FunctionDefinition':

        this.analyzeFunctionBody(
          statement,
          symbols,
          diagnostics,
          parameters
        );

        break;


      case 'ConditionStatement': {

        // Support both existing AST property names.
        const conditionStatement = statement as
          typeof statement & {
            condition?: ComparisonNode;
            comparison?: ComparisonNode;
          };

        const condition =
          conditionStatement.condition ??
          conditionStatement.comparison;

        if (!condition) {

          this.report(
            diagnostics,
            'INVALID_CONDITION',
            'Condition statement has no comparison node.'
          );

          break;

        }

        this.analyzeComparison(
          condition,
          new Set(),
          symbols,
          diagnostics,
          parameters
        );

        break;

      }

    }

  }


  /* ========================================
     Variable assignments
  ======================================== */

  private analyzeAssignment(
    statement: VariableAssignmentNode,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    const { name, value } = statement;

    const existing = symbols.get(name);


    if (
      existing?.builtin ||
      existing?.kind === 'constant' ||
      existing?.kind === 'independent'
    ) {

      this.report(
        diagnostics,
        'RESERVED_ASSIGNMENT',
        `Cannot assign a value to reserved identifier '${name}'.`,
        name
      );

      return;

    }


    if (existing?.kind === 'function') {

      this.report(
        diagnostics,
        'FUNCTION_ASSIGNMENT',
        `'${name}' is already a function.`,
        name
      );

      return;

    }


    const rhsScope = existing
      ? new Set<string>()
      : new Set<string>([name]);

    if (!existing && !this.allowImplicitParameters) {
      // Allow self-reference check to report UNDEFINED_IDENTIFIER cleanly
      rhsScope.delete(name);
    }

    this.analyzeExpression(
      value,
      rhsScope,
      symbols,
      diagnostics,
      parameters
    );

    if (!existing && rhsScope.has(name) && this.containsIdentifier(value, name)) {
      this.report(
        diagnostics,
        'UNDEFINED_IDENTIFIER',
        `Identifier '${name}' has not been defined.`,
        name
      );
      return;
    }


    symbols.set(name, {
      kind: 'variable',
      mutable: true,
    });


    parameters.delete(name);

  }

  private containsIdentifier(node: ExpressionNode, target: string): boolean {
    switch (node.kind) {
      case 'NumberLiteral':
        return false;
      case 'Identifier':
        return node.name === target;
      case 'UnaryExpression':
      case 'Factorial':
        return this.containsIdentifier(node.operand, target);
      case 'BinaryExpression':
      case 'Comparison':
        return (
          this.containsIdentifier(node.left, target) ||
          this.containsIdentifier(node.right, target)
        );
      case 'FunctionCall':
        return node.arguments.some(arg => this.containsIdentifier(arg, target));
      case 'IndexExpression':
        return (
          this.containsIdentifier(node.object, target) ||
          this.containsIdentifier(node.index, target)
        );
      case 'Derivative':
      case 'IndefiniteIntegral':
        return node.variable === target || this.containsIdentifier(node.expression, target);
      case 'DefiniteIntegral':
      case 'SummationExpression':
      case 'FiniteProductExpression':
        return (
          this.containsIdentifier(node.lowerBound, target) ||
          this.containsIdentifier(node.upperBound, target) ||
          (node.variable !== target && this.containsIdentifier(node.expression, target))
        );
    }
  }


  /* ========================================
     Function body analysis
  ======================================== */

  private analyzeFunctionBody(
    statement: FunctionDefinitionNode,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    const {
      name,
      parameters: functionParameters,
      body,
    } = statement;

    const registered = symbols.get(name);


    if (
      registered?.kind !== 'function' ||
      registered.builtin ||
      !registered.parameters
    ) {
      return;
    }


    // Function arguments are local to the function body.

    const localScope = new Set(functionParameters);


    this.analyzeExpression(
      body,
      localScope,
      symbols,
      diagnostics,
      parameters
    );

  }


  /* ========================================
     Comparison analysis
  ======================================== */

  private analyzeComparison(
    node: ComparisonNode,
    localScope: Set<string>,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    this.analyzeExpression(
      node.left,
      localScope,
      symbols,
      diagnostics,
      parameters
    );

    this.analyzeExpression(
      node.right,
      localScope,
      symbols,
      diagnostics,
      parameters
    );

  }


  /* ========================================
     Expression analysis
  ======================================== */

  private analyzeExpression(
    node: ExpressionNode,
    localScope: Set<string>,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    switch (node.kind) {

      case 'NumberLiteral':
        return;


      case 'Identifier':

        this.analyzeIdentifier(
          node.name,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;


      case 'UnaryExpression':

        this.analyzeExpression(
          node.operand,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;


      case 'BinaryExpression':

        this.analyzeExpression(
          node.left,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        this.analyzeExpression(
          node.right,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;


      case 'FunctionCall':

        for (const argument of node.arguments) {

          this.analyzeExpression(
            argument,
            localScope,
            symbols,
            diagnostics,
            parameters
          );

        }

        this.analyzeFunctionCall(
          node.name,
          node.arguments.length,
          symbols,
          diagnostics
        );

        return;


      case 'Factorial':

        this.analyzeExpression(
          node.operand,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;


      case 'IndexExpression':

        this.analyzeExpression(
          node.object,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        this.analyzeExpression(
          node.index,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;


      /* ==================================
         Differentiation
      ================================== */

      case 'Derivative': {

        if (
          !Number.isInteger(node.order) ||
          node.order <= 0
        ) {

          this.report(
            diagnostics,
            'INVALID_DERIVATIVE_ORDER',
            'The derivative order must be a positive integer.',
            node.variable
          );

        }

        const varSymbol = symbols.get(node.variable);

        if (
          !localScope.has(node.variable) &&
          (varSymbol?.kind === 'constant' ||
            varSymbol?.kind === 'function' ||
            RESERVED_KEYWORDS.has(node.variable))
        ) {
          this.report(
            diagnostics,
            'RESERVED_VARIABLE',
            `Cannot differentiate with respect to reserved identifier '${node.variable}'.`,
            node.variable
          );
          return;
        }

        this.analyzeIdentifier(
          node.variable,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        const derivativeScope = new Set([
          ...localScope,
          node.variable,
        ]);


        this.analyzeExpression(
          node.expression,
          derivativeScope,
          symbols,
          diagnostics,
          parameters
        );

        return;

      }


      /* ==================================
         Indefinite integration
      ================================== */

      case 'IndefiniteIntegral': {

        const varSymbol = symbols.get(node.variable);

        if (
          !localScope.has(node.variable) &&
          (varSymbol?.kind === 'constant' ||
            varSymbol?.kind === 'function' ||
            RESERVED_KEYWORDS.has(node.variable))
        ) {
          this.report(
            diagnostics,
            'RESERVED_VARIABLE',
            `Cannot integrate with respect to reserved identifier '${node.variable}'.`,
            node.variable
          );
          return;
        }

        this.analyzeIdentifier(
          node.variable,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        const integralScope = new Set([
          ...localScope,
          node.variable,
        ]);


        this.analyzeExpression(
          node.expression,
          integralScope,
          symbols,
          diagnostics,
          parameters
        );

        return;

      }


      /* ==================================
         Definite integration
      ================================== */

      case 'DefiniteIntegral': {

        const integralScope = new Set([
          ...localScope,
          node.variable,
        ]);


        // The integration variable is local to the integrand.

        this.analyzeExpression(
          node.expression,
          integralScope,
          symbols,
          diagnostics,
          parameters
        );


        // Integration bounds are evaluated in the outer scope.

        this.analyzeExpression(
          node.lowerBound,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        this.analyzeExpression(
          node.upperBound,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;

      }


      /* ==================================
         Finite summation
      ================================== */

      case 'SummationExpression': {

        this.analyzeBoundedOperator(
          node.expression,
          node.variable,
          node.lowerBound,
          node.upperBound,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;

      }


      /* ==================================
         Finite product
      ================================== */

      case 'FiniteProductExpression': {

        this.analyzeBoundedOperator(
          node.expression,
          node.variable,
          node.lowerBound,
          node.upperBound,
          localScope,
          symbols,
          diagnostics,
          parameters
        );

        return;

      }

    }

  }


  /* ========================================
     Finite operator scope analysis
  ======================================== */

  /**
   * Performs semantic analysis for operators such as:
   *
   * sum(expression, variable, lower, upper)
   *
   * product(expression, variable, lower, upper)
   *
   * The bounds use the surrounding scope.
   * The expression uses a new scope containing the index.
   */

  private analyzeBoundedOperator(
    expression: ExpressionNode,
    variable: string,
    lowerBound: ExpressionNode,
    upperBound: ExpressionNode,
    localScope: Set<string>,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(variable)) {

      this.report(
        diagnostics,
        'INVALID_ITERATION_VARIABLE',
        `Invalid iteration variable '${variable}'.`,
        variable
      );

      return;

    }


    // Bounds are evaluated outside the index's local scope.
    // This permits a global variable with the same name to
    // be referenced in a bound.

    this.analyzeExpression(
      lowerBound,
      localScope,
      symbols,
      diagnostics,
      parameters
    );

    this.analyzeExpression(
      upperBound,
      localScope,
      symbols,
      diagnostics,
      parameters
    );


    // The iteration variable is local to the summand/product.
    // It shadows any same-named global symbol without modifying it.

    const iterationScope = new Set([
      ...localScope,
      variable,
    ]);


    this.analyzeExpression(
      expression,
      iterationScope,
      symbols,
      diagnostics,
      parameters
    );

  }


  /* ========================================
     Identifier resolution
  ======================================== */

  private analyzeIdentifier(
    name: string,
    localScope: Set<string>,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
    parameters: Map<string, ParameterInfo>,
  ): void {

    // Locally bound identifiers do not require global symbols
    // or automatically discovered parameters.

    if (localScope.has(name)) {
      return;
    }


    const symbol = symbols.get(name);


    if (!symbol) {

      if (!this.allowImplicitParameters) {

        this.report(
          diagnostics,
          'UNDEFINED_IDENTIFIER',
          `Identifier '${name}' has not been defined.`,
          name
        );

        return;

      }


      symbols.set(name, {
        kind: 'parameter',
        defaultValue: 1,
        mutable: true,
      });

      parameters.set(name, {
        name,
        defaultValue: 1,
      });

      return;

    }


    if (symbol.kind === 'function') {

      this.report(
        diagnostics,
        'FUNCTION_REQUIRES_CALL',
        `'${name}' is a function and must be called with parentheses.`,
        name
      );

    }


    if (symbol.kind === 'parameter') {

      parameters.set(name, {
        name,
        defaultValue: symbol.defaultValue ?? 1,
      });

    }

  }


  /* ========================================
     Function-call validation
  ======================================== */

  private analyzeFunctionCall(
    name: string,
    argumentCount: number,
    symbols: Map<string, SemanticSymbol>,
    diagnostics: SemanticDiagnostic[],
  ): void {

    const symbol = symbols.get(name);


    if (!symbol) {

      this.report(
        diagnostics,
        'UNDEFINED_FUNCTION',
        `Function '${name}' is not defined.`,
        name
      );

      return;

    }


    if (symbol.kind !== 'function') {

      this.report(
        diagnostics,
        'NOT_A_FUNCTION',
        `'${name}' is a ${symbol.kind}, not a function.`,
        name
      );

      return;

    }


    const minArgs = symbol.minArgs ??
      symbol.parameters?.length ?? 0;

    const maxArgs = symbol.maxArgs ??
      symbol.parameters?.length ?? 0;


    if (
      argumentCount < minArgs ||
      argumentCount > maxArgs
    ) {

      const expected = minArgs === maxArgs
        ? `${minArgs}`
        : `${minArgs} to ${maxArgs === Infinity
          ? 'unlimited'
          : maxArgs
        }`;

      this.report(
        diagnostics,
        'INVALID_ARGUMENT_COUNT',
        `Function '${name}' expects ${expected} arguments, but received ${argumentCount}.`,
        name
      );

    }

  }

}
