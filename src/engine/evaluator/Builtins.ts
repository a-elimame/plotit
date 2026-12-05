

export class BuiltinError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'BuiltinError';
    this.code = code;
  }
}

export interface BuiltinFunction {
  name: string;
  minArgs: number;
  maxArgs: number;
  evaluate: (args: readonly number[]) => number;
}

export interface BuiltinConstant {
  name: string;
  value: number;
}


function assertFinite(value: number, name: string): number {
  if (!Number.isFinite(value)) {
    throw new BuiltinError(
      'NON_FINITE_RESULT',
      `Function '${name}' produced a non-finite result.`
    );
  }

  return value;
}


function assertDomain(
  condition: boolean,
  name: string,
  message: string
): void {
  if (!condition) {
    throw new BuiltinError(
      'DOMAIN_ERROR',
      `${name}: ${message}`
    );
  }
}


function assertArguments(
  args: readonly number[],
  min: number,
  max: number,
  name: string
): void {

  if (args.length < min || args.length > max) {
    const expected = min === max
      ? `${min}`
      : `${min} to ${max === Infinity ? 'unlimited' : max}`;

    throw new BuiltinError(
      'INVALID_ARGUMENT_COUNT',
      `${name} expects ${expected} arguments, received ${args.length}.`
    );
  }

  for (const argument of args) {
    if (!Number.isFinite(argument)) {
      throw new BuiltinError(
        'INVALID_ARGUMENT',
        `${name} requires finite numerical arguments.`
      );
    }
  }
}


function createBuiltin(
  name: string,
  minArgs: number,
  maxArgs: number,
  implementation: (args: readonly number[]) => number
): BuiltinFunction {

  return {
    name,
    minArgs,
    maxArgs,

    evaluate(args) {
      assertArguments(args, minArgs, maxArgs, name);

      const result = implementation(args);

      return assertFinite(result, name);
    },
  };
}


// ==========================================
// Trigonometric functions
// Angles are expressed in radians.
// ==========================================

const trigFunctions: BuiltinFunction[] = [

  createBuiltin('sin', 1, 1, ([x]) => Math.sin(x)),

  createBuiltin('cos', 1, 1, ([x]) => Math.cos(x)),

  createBuiltin('tan', 1, 1, ([x]) => Math.tan(x)),

  createBuiltin('asin', 1, 1, ([x]) => {
    assertDomain(
      x >= -1 && x <= 1,
      'asin',
      'Argument must be between -1 and 1.'
    );

    return Math.asin(x);
  }),

  createBuiltin('acos', 1, 1, ([x]) => {
    assertDomain(
      x >= -1 && x <= 1,
      'acos',
      'Argument must be between -1 and 1.'
    );

    return Math.acos(x);
  }),

  createBuiltin('atan', 1, 1, ([x]) => Math.atan(x)),

  createBuiltin('sinh', 1, 1, ([x]) => Math.sinh(x)),

  createBuiltin('cosh', 1, 1, ([x]) => Math.cosh(x)),

  createBuiltin('tanh', 1, 1, ([x]) => Math.tanh(x)),

];


// ==========================================
// Exponential and logarithmic functions
// ==========================================

const exponentialFunctions: BuiltinFunction[] = [

  createBuiltin('sqrt', 1, 1, ([x]) => {
    assertDomain(
      x >= 0,
      'sqrt',
      'Argument must be non-negative.'
    );

    return Math.sqrt(x);
  }),

  createBuiltin('exp', 1, 1, ([x]) => Math.exp(x)),

  createBuiltin('ln', 1, 1, ([x]) => {
    assertDomain(
      x > 0,
      'ln',
      'Argument must be positive.'
    );

    return Math.log(x);
  }),

  createBuiltin('log', 1, 2, ([x, base]) => {
    assertDomain(
      x > 0,
      'log',
      'Argument must be positive.'
    );

    if (base === undefined) {
      return Math.log10(x);
    }

    assertDomain(
      base > 0 && base !== 1,
      'log',
      'Base must be positive and different from 1.'
    );

    return Math.log(x) / Math.log(base);
  }),

  createBuiltin('log10', 1, 1, ([x]) => {
    assertDomain(
      x > 0,
      'log10',
      'Argument must be positive.'
    );

    return Math.log10(x);
  }),

];


// ==========================================
// General mathematical functions
// ==========================================

const generalFunctions: BuiltinFunction[] = [

  createBuiltin('abs', 1, 1, ([x]) => Math.abs(x)),

  createBuiltin('floor', 1, 1, ([x]) => Math.floor(x)),

  createBuiltin('ceil', 1, 1, ([x]) => Math.ceil(x)),

  createBuiltin('round', 1, 1, ([x]) => Math.round(x)),

  createBuiltin('min', 1, Infinity, args => Math.min(...args)),

  createBuiltin('max', 1, Infinity, args => Math.max(...args)),

  createBuiltin('pow', 2, 2, ([base, exponent]) =>
    Math.pow(base, exponent)
  ),

];


// ==========================================
// Built-in function registry
// ==========================================

export const BUILTINS: ReadonlyMap<string, BuiltinFunction> = new Map(
  [
    ...trigFunctions,
    ...exponentialFunctions,
    ...generalFunctions,
  ].map(fn => [fn.name, fn])
);


export function getBuiltin(name: string): BuiltinFunction | undefined {
  return BUILTINS.get(name);
}


export function isBuiltin(name: string): boolean {
  return BUILTINS.has(name);
}


// ==========================================
// Mathematical constants
// ==========================================

export const BUILTIN_CONSTANTS: ReadonlyMap<string, BuiltinConstant> = new Map([

  ['pi', {
    name: 'pi',
    value: Math.PI,
  }],

  ['e', {
    name: 'e',
    value: Math.E,
  }],

  ['tau', {
    name: 'tau',
    value: Math.PI * 2,
  }],

]);
