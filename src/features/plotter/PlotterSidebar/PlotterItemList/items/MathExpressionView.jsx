
import { useEffect, useLayoutEffect, useRef } from 'react';
import 'mathlive';


// ==========================================
// AST -> LaTeX
// ==========================================

const GREEK = {
  alpha: '\\alpha',
  beta: '\\beta',
  gamma: '\\gamma',
  delta: '\\delta',
  theta: '\\theta',
  lambda: '\\lambda',
  mu: '\\mu',
  sigma: '\\sigma',
  omega: '\\omega',
  pi: '\\pi',
  tau: '\\tau',
  phi: '\\phi',
  psi: '\\psi',
  infinity: '\\infty',
};

const FUNCTIONS = {
  sin: '\\sin',
  cos: '\\cos',
  tan: '\\tan',
  asin: '\\arcsin',
  acos: '\\arccos',
  atan: '\\arctan',
  sinh: '\\sinh',
  cosh: '\\cosh',
  tanh: '\\tanh',
  ln: '\\ln',
  log: '\\log',
  exp: '\\exp',
  min: '\\min',
  max: '\\max',
};

function identifierToLatex(name) {
  if (GREEK[name]) return GREEK[name];

  if (/^[a-zA-Z]$/.test(name)) return name;

  return `\\mathrm{${name}}`;
}


function expressionToLatex(node) {
  if (!node) return '';

  const child = key => expressionToLatex(node[key]);

  switch (node.kind) {
    case 'Program':
      return (node.body ?? [])
        .map(expressionToLatex)
        .join('\\qquad ');

    case 'ExpressionStatement':
      return child('expression');

    case 'VariableAssignment':
      return `${identifierToLatex(node.name)}=${expressionToLatex(node.value)}`;

    case 'FunctionDefinition':
      return `${identifierToLatex(node.name)}\\left(${(node.parameters ?? [])
        .map(identifierToLatex)
        .join(',')}\\right)=${expressionToLatex(node.body)}`;

    case 'ConditionStatement':
      return expressionToLatex(
        node.condition ?? node.comparison
      );

    case 'NumberLiteral':
      return String(node.raw ?? node.value);

    case 'Identifier':
      return identifierToLatex(node.name);

    case 'UnaryExpression':
      return `${node.operator}${child('operand')}`;

    case 'BinaryExpression': {
      const left = child('left');
      const right = child('right');

      switch (node.operator) {
        case '/':
          return `\\frac{${left}}{${right}}`;

        case '^':
          return `{${left}}^{${right}}`;

        case '*':
          return `{${left}}\\cdot{${right}}`;

        case '%':
          return `{${left}}\\bmod{${right}}`;

        case '!=':
          return `${left}\\ne ${right}`;

        case '<=':
          return `${left}\\le ${right}`;

        case '>=':
          return `${left}\\ge ${right}`;

        default:
          return `${left}${node.operator}${right}`;
      }
    }

    case 'FunctionCall': {
      const name = node.name ?? node.callee;
      const args = (node.arguments ?? [])
        .map(expressionToLatex);

      if (name === 'sqrt') {
        return `\\sqrt{${args[0] ?? ''}}`;
      }

      if (name === 'abs') {
        return `\\left|${args[0] ?? ''}\\right|`;
      }

      if (name === 'floor') {
        return `\\left\\lfloor${args[0] ?? ''}\\right\\rfloor`;
      }

      if (name === 'ceil') {
        return `\\left\\lceil${args[0] ?? ''}\\right\\rceil`;
      }

      if (name === 'log' && args.length === 2) {
        return `\\log_{${args[1]}}\\left(${args[0]}\\right)`;
      }

      const functionName = FUNCTIONS[name] ??
        `\\operatorname{${name}}`;

      return `${functionName}\\left(${args.join(',')}\\right)`;
    }

    case 'Factorial':
      return `{${child('operand')}}!`;

    case 'IndexExpression':
      return `{${child('object')}}_{${child('index')}}`;

    case 'Derivative': {
      const order = Number(node.order) || 1;
      const variable = identifierToLatex(node.variable);

      const numerator = order === 1
        ? 'd'
        : `d^{${order}}`;

      const denominator = order === 1
        ? `d${variable}`
        : `d${variable}^{${order}}`;

      return `\\frac{${numerator}}{${denominator}}\\left(${child('expression')}\\right)`;
    }

    case 'IndefiniteIntegral':
      return `\\int\\left(${child('expression')}\\right)\\,d${identifierToLatex(node.variable)}`;

    case 'DefiniteIntegral':
      return `\\int_{${child('lowerBound')}}^{${child('upperBound')}}\\left(${child('expression')}\\right)\\,d${identifierToLatex(node.variable)}`;

    case 'SummationExpression':
      return `\\sum_{${identifierToLatex(node.variable)}=${child('lowerBound')}}^{${child('upperBound')}}\\left(${child('expression')}\\right)`;

    case 'FiniteProductExpression':
      return `\\prod_{${identifierToLatex(node.variable)}=${child('lowerBound')}}^{${child('upperBound')}}\\left(${child('expression')}\\right)`;

    case 'Comparison': {
      const operators = {
        '!=': '\\ne',
        '<=': '\\le',
        '>=': '\\ge',
      };

      return `${child('left')}${operators[node.operator] ?? node.operator}${child('right')}`;
    }

    default:
      return '';
  }
}


// ==========================================
// Source -> LaTeX fallback
// ==========================================

function sourceToLatex(source) {
  return String(source ?? '')
    .replace(/\bpi\b/g, '\\pi')
    .replace(/\btau\b/g, '\\tau')
    .replace(/\b(sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|ln|log|exp)\s*\(/g,
      (_, name) => `\\${name}\\left(`)
    .replace(/\bsqrt\s*\(/g, '\\sqrt{')
    .replace(/\^([a-zA-Z0-9]+)/g, '^{$1}')
    .replace(/\*/g, '\\cdot ')
    .replace(/!=/g, '\\ne ')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ');
}


// ==========================================
// Balanced expression helpers
// ==========================================

const CLOSING = {
  '(': ')',
  '[': ']',
  '{': '}',
};


function findMatchingGroup(source, start) {
  const first = source[start];

  if (!CLOSING[first]) return -1;

  const stack = [];

  for (let i = start; i < source.length; i++) {
    const char = source[i];

    if (CLOSING[char]) {
      stack.push(CLOSING[char]);
      continue;
    }

    if (char === ')' || char === ']' || char === '}') {
      if (stack.pop() !== char) return -1;

      if (stack.length === 0) return i;
    }
  }

  return -1;
}


function skipSpaces(source, index) {
  while (/\s/.test(source[index] ?? '')) index++;

  return index;
}


function readGroupOrAtom(source, start) {
  const index = skipSpaces(source, start);
  const opening = source[index];

  if (CLOSING[opening]) {
    const end = findMatchingGroup(source, index);

    if (end === -1) return null;

    return {
      value: source.slice(index + 1, end),
      next: end + 1,
      grouped: true,
    };
  }

  const match = source.slice(index).match(
    /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*)/
  );

  if (!match) return null;

  return {
    value: match[0],
    next: index + match[0].length,
    grouped: false,
  };
}


function splitTopLevelEquality(source) {
  let depth = 0;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];

    if (CLOSING[char]) depth++;
    if (char === ')' || char === ']' || char === '}') depth--;

    if (char === '=' && depth === 0) {
      return [
        source.slice(0, i).trim(),
        source.slice(i + 1).trim(),
      ];
    }
  }

  return null;
}


function readDifferential(source) {
  const match = source.match(
    /^\s*d\s*([a-zA-Z][a-zA-Z0-9_]*)\s*$/
  );

  return match?.[1] ?? null;
}


// ==========================================
// Bounded operators: sum and product
// ==========================================

function parseFiniteOperator(source, start) {
  const match = /^(sum|prod|product)(?=_)/.exec(
    source.slice(start)
  );

  if (!match) return null;

  const operator = match[1] === 'sum'
    ? 'sum'
    : 'product';

  let cursor = start + match[0].length;

  // Lower bound: _(i=1)
  if (source[cursor] !== '_') return null;

  cursor++;

  const lower = readGroupOrAtom(source, cursor);

  if (!lower) return null;

  const assignment = splitTopLevelEquality(lower.value);

  if (!assignment) return null;

  const [variable, lowerBound] = assignment;

  if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(variable)) {
    return null;
  }

  cursor = skipSpaces(source, lower.next);

  // Upper bound: ^n
  if (source[cursor] !== '^') return null;

  cursor++;

  const upper = readGroupOrAtom(source, cursor);

  if (!upper) return null;

  cursor = skipSpaces(source, upper.next);

  // Expression being summed or multiplied.
  const body = readGroupOrAtom(source, cursor);

  if (!body) return null;

  return {
    value: `${operator}(${asciiMathToPlotit(body.value)}, ${variable}, ${asciiMathToPlotit(lowerBound)}, ${asciiMathToPlotit(upper.value)})`,
    next: body.next,
  };
}


// ==========================================
// Integrals
// ==========================================

function parseIntegral(source, start) {
  if (!/^int(?=[_(\s])/.test(source.slice(start))) {
    return null;
  }

  let cursor = start + 3;

  let lower = null;
  let upper = null;

  cursor = skipSpaces(source, cursor);

  if (source[cursor] === '_') {
    cursor++;

    const bound = readGroupOrAtom(source, cursor);

    if (!bound) return null;

    lower = bound.value;
    cursor = skipSpaces(source, bound.next);
  }

  if (source[cursor] === '^') {
    cursor++;

    const bound = readGroupOrAtom(source, cursor);

    if (!bound) return null;

    upper = bound.value;
    cursor = skipSpaces(source, bound.next);
  }

  const remaining = source.slice(cursor);

  let body;
  let variable;
  let next;

  if (remaining[0] === '(' || remaining[0] === '{') {
    const groupedBody = readGroupOrAtom(source, cursor);

    if (!groupedBody) return null;

    body = groupedBody.value;

    const tail = source.slice(groupedBody.next);

    variable = readDifferential(tail);

    if (!variable) return null;

    next = source.length;
  } else {
    const differentialPattern =
      /^(.*)\s*d\s*([a-zA-Z][a-zA-Z0-9_]*)\s*$/s;

    const differential = remaining.match(differentialPattern);

    if (!differential) return null;

    body = differential[1];
    variable = differential[2];

    next = source.length;
  }

  const args = [
    asciiMathToPlotit(body),
    variable,
  ];

  if (lower !== null && upper !== null) {
    args.push(
      asciiMathToPlotit(lower),
      asciiMathToPlotit(upper)
    );
  }

  return {
    value: `integrate(${args.join(', ')})`,
    next,
  };
}


// ==========================================
// Derivatives
// ==========================================

function parseDerivative(source, start) {
  const remaining = source.slice(start);

  const pattern =
    /^\s*\(*\s*d(?:\s*\^\s*\{?(\d+)\}?)?\s*\)*\s*\/\s*\(*\s*d\s*([a-zA-Z])(?:\s*\^\s*\{?\d+\}?)?\s*\)*\s*/;

  const match = remaining.match(pattern);

  if (!match) return null;

  let cursor = start + match[0].length;

  const body = readGroupOrAtom(source, cursor);

  if (!body) return null;

  const order = Number(match[1] ?? 1);
  const variable = match[2];

  return {
    value: `diff(${asciiMathToPlotit(body.value)}, ${variable}, ${order})`,
    next: body.next,
  };
}


// ==========================================
// Implicit multiplication
// ==========================================

function insertImplicitMultiplication(source) {
  const tokens = source.match(
    /(?:\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|!=|<=|>=|[+\-*/%^!(),[\]<>])/g
  ) ?? [];

  let result = '';

  for (let i = 0; i < tokens.length; i++) {
    const current = tokens[i];
    const previous = tokens[i - 1];

    if (previous) {
      const previousCanEnd =
        /^(?:\d|[a-zA-Z_])/.test(previous) ||
        [')', ']', '!'].includes(previous);

      const currentCanStart =
        /^(?:\d|[a-zA-Z_])/.test(current) ||
        ['(', '['].includes(current);

      const isFunctionCall =
        /^[a-zA-Z_][a-zA-Z_0-9]*$/.test(previous) &&
        current === '(';

      if (
        previousCanEnd &&
        currentCanStart &&
        !isFunctionCall
      ) {
        result += '*';
      }
    }

    result += current;
  }

  return result;
}


// ==========================================
// ASCIIMath -> Plotit syntax
// ==========================================

function asciiMathToPlotit(input) {
  let source = String(input ?? '')
    .replace(/[π]/g, 'pi')
    .replace(/[τ]/g, 'tau')
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/[≤]/g, '<=')
    .replace(/[≥]/g, '>=')
    .replace(/[≠]/g, '!=')
    .replace(/\u2061/g, '')
    .trim();

  if (!source) return '';

  let result = '';
  let index = 0;

  while (index < source.length) {
    const finite = parseFiniteOperator(source, index);

    if (finite) {
      result += finite.value;
      index = finite.next;
      continue;
    }

    const integral = parseIntegral(source, index);

    if (integral) {
      result += integral.value;
      index = integral.next;
      continue;
    }

    const derivative = parseDerivative(source, index);

    if (derivative) {
      result += derivative.value;
      index = derivative.next;
      continue;
    }

    const char = source[index];

    // Convert ordinary subscripts into Plotit's indexing syntax.
    if (/[a-zA-Z_]/.test(char)) {
      const identifier = source.slice(index).match(
        /^[a-zA-Z_][a-zA-Z_0-9]*/
      )[0];

      const identifierEnd = index + identifier.length;

      if (source[identifierEnd] === '_') {
        const subscript = readGroupOrAtom(
          source,
          identifierEnd + 1
        );

        if (subscript) {
          result += `${identifier}[${asciiMathToPlotit(subscript.value)}]`;
          index = subscript.next;
          continue;
        }
      }

      result += identifier;
      index = identifierEnd;
      continue;
    }

    // Recursively translate nested groups.
    if (CLOSING[char]) {
      const end = findMatchingGroup(source, index);

      if (end !== -1) {
        const inner = source.slice(index + 1, end);

        const opening = char === '{' ? '(' : char;
        const closing = CLOSING[opening];

        result += opening;
        result += asciiMathToPlotit(inner);
        result += closing;

        index = end + 1;
        continue;
      }
    }

    if (/\s/.test(char)) {
      result += ' ';
    } else {
      result += char;
    }

    index++;
  }

  return insertImplicitMultiplication(result);
}


// ==========================================
// MathLive component
// ==========================================

export default function MathExpressionView({
  ast,
  value = '',
  onChange,
  className = '',
}) {
  const fieldRef = useRef(null);

  const initializedRef = useRef(false);
  const previousValueRef = useRef(value);
  const emittedValueRef = useRef(null);

  const currentValueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  onChangeRef.current = onChange;
  currentValueRef.current = value;


  // ==========================================
  // Register MathLive events
  // ==========================================

  useEffect(() => {
    const field = fieldRef.current;

    if (!field) return;

    field.smartMode = true;
    field.smartFence = true;
    field.smartSuperscript = true;
    field.letterShapeStyle = 'tex';
    field.mathVirtualKeyboardPolicy = 'manual';

    const handleInput = () => {
      let ascii;

      try {
        ascii = field.getValue('ascii-math');
      } catch (error) {
        console.error(
          'Could not read the MathLive expression:',
          error
        );

        return;
      }

      const source = asciiMathToPlotit(ascii);

      if (source === currentValueRef.current) return;

      emittedValueRef.current = source;
      onChangeRef.current?.(source);
    };

    field.addEventListener('input', handleInput);

    return () => {
      field.removeEventListener('input', handleInput);
    };

  }, []);


  // ==========================================
  // Synchronize external Plotit changes
  // ==========================================

  useLayoutEffect(() => {
    const field = fieldRef.current;

    if (!field) return;

    const nextLatex = ast
      ? expressionToLatex(ast)
      : sourceToLatex(value);

    // Initialize once. MathLive itself handles all subsequent
    // cursor movement, selection and structural editing.
    if (!initializedRef.current) {
      field.setValue(nextLatex, {
        silenceNotifications: true,
      });

      initializedRef.current = true;
      previousValueRef.current = value;

      return;
    }

    // This update originated from MathLive itself.
    // Do not reset the field or disturb its cursor.
    if (emittedValueRef.current === value) {
      emittedValueRef.current = null;
      previousValueRef.current = value;
      return;
    }

    // Only update MathLive when the source was changed externally.
    if (value !== previousValueRef.current) {
      field.setValue(nextLatex, {
        silenceNotifications: true,
      });

      previousValueRef.current = value;
      emittedValueRef.current = null;
    }

  }, [ast, value]);


  return (
    <div className={`math-expression-view ${className}`}>
      <style>{`
        .math-expression-view {
          display: flex;
          align-items: center;
          width: 100%;
          min-width: 0;
          color: var(--text-primary, inherit);
        }

        .math-expression-view math-field {
          display: block;
          width: 100%;
          min-width: 0;
          min-height: 42px;
          padding: 7px 9px;
          border: 1px solid transparent;
          border-radius: 7px;
          outline: none;
          background: transparent;
          color: inherit;
          font-size: 21px;

          --hue: 212;
          --primary: var(--accent, #579BFF);
          --caret-color: var(--accent, #579BFF);
          --selection-background-color: rgba(87, 155, 255, 0.22);
          --contains-highlight-background-color: rgba(87, 155, 255, 0.10);

          transition:
            background 120ms ease,
            border-color 120ms ease;
        }

        .math-expression-view math-field:hover {
          background: rgba(128, 128, 128, 0.035);
        }

        .math-expression-view math-field:focus-within {
          border-color: var(--accent, #579BFF);
          background: rgba(128, 128, 128, 0.045);
        }

        .math-expression-view math-field::part(virtual-keyboard-toggle),
        .math-expression-view math-field::part(menu-toggle) {
          display: none;
        }
      `}</style>

      <math-field
        ref={fieldRef}
        class="plotit-mathfield"
        aria-label="Editable mathematical expression"
        math-virtual-keyboard-policy="manual"
        smart-mode
        smart-fence
        smart-superscript
      />
    </div>
  );
}
