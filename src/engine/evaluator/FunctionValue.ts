

import type {
  ExpressionNode,
  FunctionDefinitionNode,
} from '../compiler/AST.ts';


export class FunctionValueError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'FunctionValueError';
    this.code = code;
  }
}


export type ExpressionEvaluator = (
  expression: ExpressionNode,
  localScope: ReadonlyMap<string, number>
) => number;


export default class FunctionValue {

  readonly name: string;
  readonly parameters: readonly string[];
  readonly body: ExpressionNode;
  readonly definition: FunctionDefinitionNode;


  constructor(definition: FunctionDefinitionNode) {
    this.name = definition.name;
    this.parameters = [...definition.parameters];
    this.body = definition.body;
    this.definition = definition;

    this.validateDefinition();
  }


  // ==========================================
  // Definition validation
  // ==========================================

  private validateDefinition(): void {

    const seen = new Set<string>();

    for (const parameter of this.parameters) {
      if (seen.has(parameter)) {
        throw new FunctionValueError(
          'DUPLICATE_PARAMETER',
          `Parameter '${parameter}' is declared more than once in function '${this.name}'.`
        );
      }

      seen.add(parameter);
    }
  }


  // ==========================================
  // Function information
  // ==========================================

  get arity(): number {
    return this.parameters.length;
  }


  // ==========================================
  // Argument validation
  // ==========================================

  validateArguments(args: readonly number[]): void {

    if (args.length !== this.arity) {
      throw new FunctionValueError(
        'INVALID_ARGUMENT_COUNT',
        `Function '${this.name}' expects ${this.arity} arguments, but received ${args.length}.`
      );
    }

    for (let i = 0; i < args.length; i++) {
      if (typeof args[i] !== 'number') {
        throw new FunctionValueError(
          'INVALID_ARGUMENT',
          `Argument ${i + 1} of function '${this.name}' must be a number.`
        );
      }
    }
  }


  // ==========================================
  // Local scope creation
  // ==========================================

  createLocalScope(
    args: readonly number[]
  ): Map<string, number> {

    this.validateArguments(args);

    const localScope = new Map<string, number>();

    for (let i = 0; i < this.parameters.length; i++) {
      localScope.set(this.parameters[i], args[i]);
    }

    return localScope;
  }


  // ==========================================
  // Function execution
  // ==========================================

  invoke(
    args: readonly number[],
    evaluate: ExpressionEvaluator
  ): number {

    const localScope = this.createLocalScope(args);

    return evaluate(this.body, localScope);
  }

}
