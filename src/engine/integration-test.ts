

import Lexer from './lexer/Lexer.ts';
import Compiler from './compiler/Compiler.ts';
import Workspace from './environment/Workspace.ts';

const workspace = new Workspace();
const compiler = new Compiler(new Lexer(), workspace);

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function test(name: string, callback: () => void): void {
  try {
    callback();
    passed++;
    console.log(`%c PASS %c ${name}`, 'color: #4ade80; font-weight: bold', 'color: inherit');
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}`, error);
  }
}

function expectNumber(
  result: ReturnType<typeof compiler.run>,
  expected: number,
  label: string,
  tolerance = 1e-8
): void {
  assert(result.success, `${label}: ${JSON.stringify(result.diagnostics)}`);

  assert(
    typeof result.value === 'number',
    `${label}: Expected a number, received ${String(result.value)}`
  );

  const numericValue = result.value as number;

  assert(
    Math.abs(numericValue - expected) <= tolerance,
    `${label}: Expected ${expected}, received ${numericValue}`
  );
}


// ==========================================
// 1. Basic arithmetic
// ==========================================

test('Arithmetic and operator precedence', () => {
  const result = compiler.run('2 + 3 * 4');
  expectNumber(result, 14, 'Arithmetic');
});


test('Right-associative exponentiation', () => {
  const result = compiler.run('2^3^2');
  expectNumber(result, 512, 'Exponentiation');
});


test('Factorial', () => {
  const result = compiler.run('5!');
  expectNumber(result, 120, 'Factorial');
});


// ==========================================
// 2. Built-in functions and constants
// ==========================================

test('Trigonometric functions and constants', () => {
  const result = compiler.run('sin(pi / 2)');
  expectNumber(result, 1, 'Sine');
});


test('Logarithms', () => {
  const result = compiler.run('log(100)');
  expectNumber(result, 2, 'Logarithm');
});


test('Square root', () => {
  const result = compiler.run('sqrt(25)');
  expectNumber(result, 5, 'Square root');
});


// ==========================================
// 3. Variable assignments
// ==========================================

test('Variable assignment', () => {
  const result = compiler.run('a := 5');
  expectNumber(result, 5, 'Assignment');

  assert(
    workspace.getSymbol('a')?.kind === 'variable',
    'Variable a was not registered.'
  );
});


test('Persistent variable lookup', () => {
  const result = compiler.run('a * 3');
  expectNumber(result, 15, 'Persistent variable');
});


// ==========================================
// 4. User-defined functions
// ==========================================

test('Function definition', () => {
  const result = compiler.run('f(x) := a*x^2');

  assert(result.success, JSON.stringify(result.diagnostics));

  assert(
    workspace.getSymbol('f')?.kind === 'function',
    'Function f was not registered.'
  );
});


test('Function invocation', () => {
  const result = compiler.run('f(3)');
  expectNumber(result, 45, 'Function invocation');
});


test('Nested function definitions and calls', () => {
  const definition = compiler.run('g(x) := f(x) + 3');

  assert(definition.success, JSON.stringify(definition.diagnostics));

  const result = compiler.run('g(2)');
  expectNumber(result, 23, 'Nested function call');
});


// ==========================================
// 5. Parameters
// ==========================================

test('Free parameter discovery', () => {
  const isolatedCompiler = new Compiler(
    new Lexer(),
    new Workspace()
  );

  const result = isolatedCompiler.compile('a*x^2');

  assert(result.success, JSON.stringify(result.diagnostics));

  assert(
    result.parameters.some(parameter => parameter.name === 'a'),
    'Free parameter a was not discovered.'
  );

  assert(
    !result.parameters.some(parameter => parameter.name === 'x'),
    'Independent variable x should not become a slider.'
  );
});


// ==========================================
// 6. Differentiation
// ==========================================

test('Numerical differentiation', () => {
  const compilation = compiler.compile('diff(x^2, x)');

  assert(compilation.success, JSON.stringify(compilation.diagnostics));

  const statement = compilation.ast!.body[0];

  if (statement.kind !== 'ExpressionStatement') {
    throw new Error('Expected an expression statement.');
  }

  const result = compiler.getEvaluator().evaluateAt(
    statement.expression,
    'x',
    3
  );

  assert(
    Math.abs(result - 6) < 0.001,
    `Expected derivative approximately 6, received ${result}.`
  );
});


// ==========================================
// 7. Integration
// ==========================================

test('Definite numerical integration', () => {
  const result = compiler.run(
    'integrate(x^2, x, 0, 3)'
  );

  expectNumber(result, 9, 'Definite integration');
});


// ==========================================
// 8. Error handling
// ==========================================

test('Invalid syntax is rejected', () => {
  const result = compiler.run('2 + * 3');

  assert(!result.success, 'Invalid syntax was accepted.');
});


test('Undefined functions are rejected', () => {
  const result = compiler.run('unknown(2)');

  assert(!result.success, 'Undefined function was accepted.');

  assert(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'UNDEFINED_FUNCTION'
    ),
    'Expected UNDEFINED_FUNCTION diagnostic.'
  );
});


test('Invalid mathematical domains are rejected', () => {
  const result = compiler.run('sqrt(-1)');

  assert(!result.success, 'sqrt(-1) should fail.');

  assert(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'DOMAIN_ERROR'
    ),
    'Expected DOMAIN_ERROR diagnostic.'
  );
});


test('Division by zero is rejected', () => {
  const result = compiler.run('10 / 0');

  assert(!result.success, 'Division by zero was accepted.');

  assert(
    result.diagnostics.some(
      diagnostic => diagnostic.code === 'DIVISION_BY_ZERO'
    ),
    'Expected DIVISION_BY_ZERO diagnostic.'
  );
});


// ==========================================
// Final report
// ==========================================

console.log('\n========== INTEGRATION TEST REPORT ==========');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);
console.log('=============================================');

if (failed > 0) {
  throw new Error(`${failed} integration test(s) failed.`);
}

console.log('%c ALL TESTS PASSED ', 'background: #166534; color: white; font-weight: bold; padding: 6px;');
