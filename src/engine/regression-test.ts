import Lexer from './lexer/Lexer.ts';
import InputStream from './lexer/InputStream.ts';
import parse from './parser/Parser.ts';
import treeToAST from './compiler/TreeToAST.ts';
import Compiler from './compiler/Compiler.ts';
import Workspace from './environment/Workspace.ts';
import { isReservedIdentifier } from './compiler/SemanticAnalyzer.ts';
import {
  asciiMathToPlotit,
  expressionToLatex,
  latexToPlotit,
  sourceToLatex,
} from '../features/plotter/PlotterSidebar/PlotterItemList/items/mathConversion.js';
import { getExpressionColor } from '../features/plotter/expressionColors.js';
import {
  canRegisterSliderName,
  syncWorkspace,
} from '../features/plotter/workspaceSync.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function assertClose(actual: unknown, expected: number, label: string, tolerance = 1e-8): void {
  assert(typeof actual === 'number' && Number.isFinite(actual), `${label}: expected finite number, got ${String(actual)}`);
  assert(Math.abs((actual as number) - expected) <= tolerance, `${label}: expected ${expected}, got ${actual}`);
}

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL  ${name}`, error);
  }
}

function createPlotterCompiler(): Compiler {
  const compiler = new Compiler(new Lexer(), new Workspace());
  compiler.setAllowImplicitParameters(false);
  return compiler;
}

// ==========================================
// 1. Bug C: Division pipeline end-to-end
// ==========================================

test('Division: Lexer produces DIVIDE token for numeric and symbolic division', () => {
  const lexer = new Lexer();
  const stream = new InputStream('', lexer.tokenize.bind(lexer));

  stream.input = '3/4';
  assert(
    stream.tokenList.map(t => `${t.type}:${t.lexeme}`).join(' ') ===
      'NUM:3 DIVIDE:/ NUM:4 EOF:',
    `Unexpected tokens for 3/4: ${stream.tokenList.map(t => t.type).join(' ')}`
  );

  stream.input = '3/4/2';
  assert(
    stream.tokenList.filter(t => t.type === 'DIVIDE').length === 2,
    'Expected two DIVIDE tokens for 3/4/2'
  );
});

test('Division: AST contains BinaryExpression with operator / and preserves operand order', () => {
  const lexer = new Lexer();
  const stream = new InputStream('', lexer.tokenize.bind(lexer));
  stream.input = '3/4';
  const parsed = parse(stream);
  assert(parsed.success && parsed.parseTree !== null, 'Parse failed for 3/4');

  const ast = treeToAST(parsed.parseTree!);
  const stmt = ast.body[0];
  assert(stmt.kind === 'ExpressionStatement', 'Expected ExpressionStatement');
  if (stmt.kind === 'ExpressionStatement') {
    assert(stmt.expression.kind === 'BinaryExpression', 'Expected BinaryExpression');
    if (stmt.expression.kind === 'BinaryExpression') {
      assert(stmt.expression.operator === '/', `Expected / operator, got ${stmt.expression.operator}`);
      assert(
        stmt.expression.left.kind === 'NumberLiteral' && stmt.expression.left.value === 3,
        'Expected left operand 3'
      );
      assert(
        stmt.expression.right.kind === 'NumberLiteral' && stmt.expression.right.value === 4,
        'Expected right operand 4'
      );
    }
  }
});

test('Division: All numeric and symbolic division cases evaluate accurately', () => {
  const compiler = new Compiler(new Lexer(), new Workspace());

  const scalarCases: Array<[string, number]> = [
    ['3/4', 0.75],
    ['10/2', 5],
    ['1/2 + 1/4', 0.75],
    ['3/(1+2)', 1],
    ['(3+1)/2', 2],
    ['-3/4', -0.75],
    ['3/4/2', 0.375],
    ['((3)/(4))', 0.75],
  ];

  for (const [source, expected] of scalarCases) {
    const res = compiler.run(source);
    assert(res.success, `${source} failed: ${JSON.stringify(res.diagnostics)}`);
    assertClose(res.value, expected, source);
  }

  const xCases: Array<[string, number, number]> = [
    ['x/2', 6, 3],
    ['1/x', 4, 0.25],
  ];

  for (const [source, xVal, expected] of xCases) {
    const comp = compiler.compile(source);
    assert(comp.success && comp.ast !== null, `${source} failed to compile`);
    const stmt = comp.ast!.body[0];
    assert(stmt.kind === 'ExpressionStatement', 'Expected ExpressionStatement');
    if (stmt.kind === 'ExpressionStatement') {
      const actual = compiler.getEvaluator().evaluateAt(stmt.expression, 'x', xVal);
      assertClose(actual, expected, `${source} at x=${xVal}`);
    }
  }
});

test('Division: MathExpressionView LaTeX & ASCIIMath conversion handles braced, unbraced, and inline fractions', () => {
  const compiler = new Compiler(new Lexer(), new Workspace());

  const latexCases: Array<[string, number]> = [
    ['\\frac{3}{4}', 0.75],
    ['\\frac34', 0.75],
    ['\\frac{3}4', 0.75],
    ['\\frac3{4}', 0.75],
    ['3/4', 0.75],
    ['\\frac{10}{2}', 5],
    ['\\frac{1}{2}+\\frac{1}{4}', 0.75],
    ['\\frac{3}{1+2}', 1],
    ['\\frac{3+1}{2}', 2],
    ['-\\frac{3}{4}', -0.75],
    ['\\frac{\\frac{3}{4}}{2}', 0.375],
    ['3/4/2', 0.375],
    ['\\frac\\pi2', Math.PI / 2],
  ];

  for (const [latex, expected] of latexCases) {
    const plotit = latexToPlotit(latex);
    const res = compiler.run(plotit);
    assert(res.success, `LaTeX "${latex}" -> "${plotit}" failed: ${JSON.stringify(res.diagnostics)}`);
    assertClose(res.value, expected, `LaTeX "${latex}" -> "${plotit}"`);
  }

  assertClose(compiler.run(asciiMathToPlotit('3/4')).value, 0.75, 'ascii 3/4');
  assertClose(compiler.run(asciiMathToPlotit('(3)/(4)')).value, 0.75, 'ascii (3)/(4)');
  assert(latexToPlotit('\\frac{3}{\\placeholder{}}') === '((3)/())', 'Incomplete fraction should not emit placeholder()');
});

test('MathExpressionView conversion: multi-letter functions, calculus, bounded ops, and round-trips', () => {
  const compiler = createPlotterCompiler();

  assert(latexToPlotit('sin(x)') === 'sin(x)', `Expected sin(x), got ${latexToPlotit('sin(x)')}`);
  assert(latexToPlotit('\\sin\\left(x\\right)') === 'sin(x)', 'Expected \\sin\\left(x\\right) -> sin(x)');
  assert(latexToPlotit('diff(x^2,x)') === 'diff(x^2,x)', 'Expected diff(x^2,x)');
  assert(latexToPlotit('\\frac{d}{dx}\\left(x^2\\right)+1') === 'diff(x^2,x,1)+1', `Got ${latexToPlotit('\\frac{d}{dx}\\left(x^2\\right)+1')}`);
  assertClose(compiler.run(latexToPlotit('\\sum_{i=1}^{5}i^{2}')).value, 55, 'LaTeX sum');
  assertClose(compiler.run(latexToPlotit('\\prod_{i=1}^{5}i')).value, 120, 'LaTeX prod');
  assertClose(compiler.run(latexToPlotit('\\int_{0}^{3}x^{2}\\,dx')).value, 9, 'LaTeX definite integral');
  assertClose(compiler.run(latexToPlotit('\\log_{2}\\left(8\\right)')).value, 3, 'LaTeX log base');
  assertClose(compiler.run(latexToPlotit('\\left|-7\\right|')).value, 7, 'LaTeX abs');
  assertClose(compiler.run(asciiMathToPlotit('sum_(i=1)^5(i^2)')).value, 55, 'ASCIIMath sum');
  assert(latexToPlotit('a\\coloneq 5') === 'a:=5', 'LaTeX assignment');

  const assignAst = compiler.compile('a := 5').ast!;
  assert(expressionToLatex(assignAst).includes('\\coloneq'), 'Assignment AST->LaTeX must keep \\coloneq');

  const parenAst = compiler.compile('(1 + 2) * 3').ast!;
  const parenRoundTrip = latexToPlotit(expressionToLatex(parenAst));
  assertClose(compiler.run(parenRoundTrip).value, 9, `Parentheses preserved: ${parenRoundTrip}`);

  assert(sourceToLatex('sqrt(x + 1)') === '\\sqrt{x + 1}', `Got ${sourceToLatex('sqrt(x + 1)')}`);
});

// ==========================================
// 2. Bug A: Parameter registration & sync
// ==========================================

test('Parameters: validates invalid, reserved, and duplicate slider names', () => {
  const compiler = createPlotterCompiler();
  const workspace = compiler.getWorkspace();

  assert(!canRegisterSliderName('', workspace), 'Empty name rejected');
  assert(!canRegisterSliderName('1abc', workspace), 'Digit-leading name rejected');
  assert(!canRegisterSliderName('a-b', workspace), 'Hyphenated name rejected');
  assert(!canRegisterSliderName('pi', workspace), 'Builtin constant pi rejected');
  assert(!canRegisterSliderName('e', workspace), 'Builtin constant e rejected');
  assert(!canRegisterSliderName('x', workspace), 'Independent variable x rejected');
  assert(!canRegisterSliderName('sin', workspace), 'Builtin function sin rejected');
  assert(!canRegisterSliderName('diff', workspace), 'Keyword diff rejected');
  assert(isReservedIdentifier('integrate'), 'Keyword integrate is reserved');
  assert(canRegisterSliderName('a', workspace), 'Valid free parameter a accepted');

  workspace.parameterStore.register('a', { value: 1, defaultValue: 1, min: -9, max: 11, step: 0.1 });
  workspace.symbolTable.set('a', { kind: 'parameter', defaultValue: 1, mutable: true, builtin: false });
  assert(!canRegisterSliderName('a', workspace), 'Duplicate parameter a rejected');
});

test('Parameters: workspaceSync updates multiple expressions, assignments, functions, removal, and undo/redo', () => {
  const compiler = createPlotterCompiler();
  const workspace = compiler.getWorkspace();

  // Before slider: a*x^2 and a+1 both fail with UNDEFINED_IDENTIFIER for 'a'
  const items = [
    { id: 1, value: 'a + 1' },
    { id: 2, value: 'a * x^2' },
  ];
  syncWorkspace({ compiler, items, manualSliders: [] });
  const c1Before = compiler.compile(items[0].value);
  const c2Before = compiler.compile(items[1].value);
  assert(!c1Before.success && c1Before.diagnostics[0].code === 'UNDEFINED_IDENTIFIER', 'Item 1 needs a');
  assert(!c2Before.success && c2Before.diagnostics[0].code === 'UNDEFINED_IDENTIFIER', 'Item 2 needs a');

  // Register slider a = 1
  const manualSliders = [{ name: 'a', value: 1, min: -9, max: 11, step: 0.1 }];
  syncWorkspace({ compiler, items, manualSliders });
  assert(workspace.getSymbol('a')?.kind === 'parameter', 'Symbol a registered as parameter');
  assertClose(compiler.run('a + 1').value, 2, 'Item 1 compiles & evaluates to 2');
  const c2After = compiler.compile('a * x^2');
  assert(c2After.success, 'Item 2 compiles after slider a registered');

  // Move slider a -> 3
  assert(workspace.setParameterValue('a', 3), 'Update slider a to 3');
  assertClose(compiler.run('a + 1').value, 4, 'Item 1 updates to 4 when slider moves');
  const stmt2 = c2After.ast!.body[0];
  if (stmt2.kind === 'ExpressionStatement') {
    assertClose(compiler.getEvaluator().evaluateAt(stmt2.expression, 'x', 2), 12, 'Graph evaluates 3 * 2^2 = 12');
  }

  // Remove slider a -> both items become invalid again
  syncWorkspace({ compiler, items, manualSliders: [] });
  assert(!workspace.hasSymbol('a'), 'Symbol a removed');
  assert(!compiler.compile('a + 1').success, 'Item 1 invalid after parameter removed');
  assert(!compiler.compile('a * x^2').success, 'Item 2 invalid after parameter removed');

  // Assignment-based parameter and function definitions across items
  const itemsWithDefs = [
    { id: 1, value: 'k := 5' },
    { id: 2, value: 'f(t) := k * t^2' },
    { id: 3, value: 'f(2)' },
  ];
  syncWorkspace({ compiler, items: itemsWithDefs, manualSliders: [] });
  assert(workspace.getParameterValue('k') === 5, 'Assignment k := 5 registered');
  assert(workspace.getSymbol('f')?.kind === 'function', 'Function f registered');
  assertClose(compiler.run('f(2)').value, 20, 'f(2) evaluates using k := 5');

  // Dragging k slider to 2 is preserved across adding unrelated item 4
  workspace.setParameterValue('k', 2);
  syncWorkspace({
    compiler,
    items: [...itemsWithDefs, { id: 4, value: 'x' }],
    manualSliders: [],
  });
  assertClose(workspace.getParameterValue('k'), 2, 'Dragged assignment parameter preserved');
  assertClose(compiler.run('f(3)').value, 18, 'f(3) uses preserved k = 2');

  // Removing definition cleans up workspace (undo/remove simulation)
  syncWorkspace({ compiler, items: [{ id: 3, value: 'f(2)' }], manualSliders: [] });
  assert(!workspace.hasSymbol('k'), 'k cleaned up on removal');
  assert(!workspace.hasSymbol('f'), 'f cleaned up on removal');
  assert(!compiler.compile('f(2)').success, 'f(2) invalid after f removed');
});

// ==========================================
// 3. Bug B: Expression colors independence
// ==========================================

test('Colors: expression colors depend strictly on item id and stay independent', () => {
  const c1 = getExpressionColor(1);
  const c2 = getExpressionColor(2);
  const c3 = getExpressionColor(3);

  assert(c1 !== c2 && c2 !== c3 && c1 !== c3, 'First three items have distinct colors');
  assert(getExpressionColor(1) === c1, 'Color for id 1 is stable');
  assert(getExpressionColor(2) === c2, 'Color for id 2 is stable');
  assert(getExpressionColor(3) === c3, 'Color for id 3 is stable');
  // Removing id 1 leaves remaining items with ids 2 and 3 keeping c2 and c3
  const remaining = [{ id: 2 }, { id: 3 }];
  assert(getExpressionColor(remaining[0].id) === c2, 'Item 2 keeps its color after item 1 removed');
  assert(getExpressionColor(remaining[1].id) === c3, 'Item 3 keeps its color after item 1 removed');
});

// ==========================================
// 4. Mathematical engine audit
// ==========================================

test('Lexer: rejects invalid non-whitespace characters and respects longest-match & priority', () => {
  const compiler = new Compiler(new Lexer(), new Workspace());

  const badChar = compiler.run('3 + @4');
  assert(!badChar.success && badChar.diagnostics[0].code === 'LEXICAL_ERROR', 'Invalid char @ rejected');

  const badColon = compiler.run('3:+4');
  assert(!badColon.success && badColon.diagnostics[0].code === 'LEXICAL_ERROR', 'Invalid char : rejected');

  const lexer = new Lexer();
  const stream = new InputStream('', lexer.tokenize.bind(lexer));
  stream.input = 'diff2 + diff(x, x) + prod(i,i,1,2) + product(i,i,1,2)';
  const types = stream.tokenList.map(t => `${t.type}:${t.lexeme}`);
  assert(types[0] === 'ID:diff2', 'diff2 is ID, not DIFF');
  assert(types[2] === 'DIFF:diff', 'diff is DIFF');
  assert(types.includes('PRODUCT:prod') && types.includes('PRODUCT:product'), 'prod & product tokenized as PRODUCT');
});

test('Parser & Evaluator: precedence, associativity, unary, factorials, comparisons, calculus, bounded ops', () => {
  const compiler = new Compiler(new Lexer(), new Workspace());

  assertClose(compiler.run('2 + 3 * 4').value, 14, 'precedence');
  assertClose(compiler.run('2^3^2').value, 512, 'right-assoc power');
  assertClose(compiler.run('-3^2').value, -9, 'unary minus lower than power');
  assertClose(compiler.run('(-3)^2').value, 9, 'parenthesized negative power');
  assertClose(compiler.run('1 - 2 - 3').value, -4, 'left-assoc subtraction');
  assertClose(compiler.run('12 / 3 / 2').value, 2, 'left-assoc division');
  assertClose(compiler.run('2^3!').value, 64, 'factorial higher than power');
  assertClose(compiler.run('10 % 3').value, 1, 'modulo');
  assertClose(compiler.run('1e-3 + 2.5e2').value, 250.001, 'scientific notation');
  assert(compiler.run('(1 + 2 = 3)').value === true, 'parenthesized comparison');
  assert(compiler.run('3 != 4').value === true, 'not equals');
  assertClose(compiler.run('sum(prod(j, j, 1, i), i, 1, 4)').value, 33, 'nested sum/prod');
  assertClose(compiler.run('integrate(x^2, x, 0, 3)').value, 9, 'definite integral');
  assertClose(compiler.run('integrate(x^2, x, 3, 0)').value, -9, 'reversed bounds integral');

  const diffComp = compiler.compile('diff(x^3, x, 2)');
  assert(diffComp.success && diffComp.ast !== null, '2nd derivative compiles');
  const diffStmt = diffComp.ast!.body[0];
  if (diffStmt.kind === 'ExpressionStatement') {
    assertClose(compiler.getEvaluator().evaluateAt(diffStmt.expression, 'x', 4), 24, '2nd derivative of x^3 at 4', 1e-4);
  }
});

test('Semantic & Evaluator: catches errors cleanly and rolls back failed executions', () => {
  const compiler = createPlotterCompiler();

  assert(compiler.run('a := a + 1').diagnostics[0]?.code === 'UNDEFINED_IDENTIFIER', 'Self-ref assignment rejected');
  assert(compiler.run('diff(y^2, y)').diagnostics[0]?.code === 'UNDEFINED_IDENTIFIER', 'diff wrt undefined var rejected');
  assert(compiler.run('diff(x^2, pi)').diagnostics[0]?.code === 'RESERVED_VARIABLE', 'diff wrt constant rejected');
  assert(compiler.run('unknown(2)').diagnostics[0]?.code === 'UNDEFINED_FUNCTION', 'undefined function rejected');
  assert(compiler.run('sin(1, 2)').diagnostics[0]?.code === 'INVALID_ARGUMENT_COUNT', 'wrong arity rejected');
  assert(compiler.run('(-2)^0.5').diagnostics[0]?.code === 'NON_FINITE_RESULT', 'complex result rejected');
  assert(compiler.run('171!').diagnostics[0]?.code === 'INVALID_FACTORIAL', 'overflow factorial rejected');
  assert(compiler.run('10 % 0').diagnostics[0]?.code === 'MODULO_BY_ZERO', 'modulo by zero rejected');

  // Failed assignment must not leave broken variable in workspace
  const divZeroAssign = compiler.run('broken := 10 / 0');
  assert(!divZeroAssign.success && divZeroAssign.diagnostics[0]?.code === 'DIVISION_BY_ZERO', 'broken := 10/0 fails');
  assert(!compiler.getWorkspace().hasSymbol('broken'), 'Failed execution rolled back workspace');
});

console.log(`\n========== REGRESSION TEST REPORT ==========`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);
console.log(`============================================`);

if (failed > 0) {
  throw new Error(`${failed} regression test(s) failed.`);
}
