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

function getPrecedence(node) {
  if (!node) return 5;

  switch (node.kind) {
    case 'Comparison':
      return 0;

    case 'BinaryExpression':
      if (node.operator === '+' || node.operator === '-') return 1;
      if (
        node.operator === '*' ||
        node.operator === '/' ||
        node.operator === '%'
      ) {
        return 2;
      }
      if (node.operator === '^') return 4;
      return 2;

    case 'UnaryExpression':
      return 3;

    default:
      return 5;
  }
}

function wrapLatexIfNeeded(node, minPrecedence) {
  const latex = expressionToLatex(node);

  if (getPrecedence(node) < minPrecedence) {
    return `\\left(${latex}\\right)`;
  }

  return latex;
}

export function expressionToLatex(node) {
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
      return `${identifierToLatex(node.name)}\\coloneq ${expressionToLatex(node.value)}`;

    case 'FunctionDefinition':
      return `${identifierToLatex(node.name)}\\left(${(node.parameters ?? [])
        .map(identifierToLatex)
        .join(',')}\\right)\\coloneq ${expressionToLatex(node.body)}`;

    case 'ConditionStatement':
      return expressionToLatex(
        node.condition ?? node.comparison
      );

    case 'NumberLiteral':
      return String(node.raw ?? node.value);

    case 'Identifier':
      return identifierToLatex(node.name);

    case 'UnaryExpression':
      return `${node.operator}${wrapLatexIfNeeded(node.operand, 3)}`;

    case 'BinaryExpression': {
      switch (node.operator) {
        case '/':
          return `\\frac{${child('left')}}{${child('right')}}`;

        case '^':
          return `{${wrapLatexIfNeeded(node.left, 5)}}^{${child('right')}}`;

        case '*':
          return `{${wrapLatexIfNeeded(node.left, 2)}}\\cdot{${wrapLatexIfNeeded(node.right, 2)}}`;

        case '%':
          return `{${wrapLatexIfNeeded(node.left, 2)}}\\bmod{${wrapLatexIfNeeded(node.right, 3)}}`;

        case '+':
          return `${wrapLatexIfNeeded(node.left, 1)}+${wrapLatexIfNeeded(node.right, 1)}`;

        case '-':
          return `${wrapLatexIfNeeded(node.left, 1)}-${wrapLatexIfNeeded(node.right, 2)}`;

        case '!=':
          return `${child('left')}\\ne ${child('right')}`;

        case '<=':
          return `${child('left')}\\le ${child('right')}`;

        case '>=':
          return `${child('left')}\\ge ${child('right')}`;

        default:
          return `${child('left')}${node.operator}${child('right')}`;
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
      return `{${wrapLatexIfNeeded(node.operand, 5)}}!`;

    case 'IndexExpression':
      return `{${wrapLatexIfNeeded(node.object, 5)}}_{${child('index')}}`;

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

function replaceBalancedFunctionCall(source, fnName, latexStart, latexEnd) {
  let result = '';
  let cursor = 0;
  const pattern = new RegExp(`\\b${fnName}\\s*\\(`, 'g');

  for (const match of source.matchAll(pattern)) {
    const start = match.index;
    const openParen = start + match[0].length - 1;
    const closeParen = findMatchingGroup(source, openParen);

    if (closeParen === -1) {
      continue;
    }

    if (start < cursor) {
      continue;
    }

    result += source.slice(cursor, start);
    const inner = replaceBalancedFunctionCall(
      source.slice(openParen + 1, closeParen),
      fnName,
      latexStart,
      latexEnd
    );
    result += `${latexStart}${inner}${latexEnd}`;
    cursor = closeParen + 1;
  }

  result += source.slice(cursor);
  return result;
}

export function sourceToLatex(source) {
  let normalized = String(source ?? '')
    .replace(/[⁄∕／]/g, '/');

  normalized = replaceBalancedFunctionCall(
    normalized,
    'sqrt',
    '\\sqrt{',
    '}'
  );

  return normalized
    .replace(/:=/g, '\\coloneq ')
    .replace(/\bpi\b/g, '\\pi')
    .replace(/\btau\b/g, '\\tau')
    .replace(/\b(sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|ln|log|exp)\s*\(/g,
      (_, name) => `\\${name}\\left(`)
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
// LaTeX groups and arguments
// ==========================================

function readLatexGroup(source, start) {
  const index = skipSpaces(source, start);

  if (source[index] !== '{') return null;

  let depth = 0;

  for (let i = index; i < source.length; i++) {
    const char = source[i];

    if (char === '\\') {
      i++;
      continue;
    }

    if (char === '{') {
      depth++;
    } else if (char === '}') {
      depth--;

      if (depth === 0) {
        return {
          value: source.slice(index + 1, i),
          next: i + 1,
        };
      }
    }
  }

  return null;
}

function readLatexLeftRight(source, start) {
  const index = skipSpaces(source, start);

  if (!source.startsWith('\\left', index)) return null;

  let cursor = skipSpaces(source, index + '\\left'.length);
  let openDelim = source[cursor];

  if (openDelim === '\\') {
    const cmd = source.slice(cursor).match(/^\\([a-zA-Z]+|.)/);
    if (!cmd) return null;
    openDelim = cmd[0];
    cursor += cmd[0].length;
  } else {
    cursor += 1;
  }

  const closeMap = {
    '(': ')',
    '[': ']',
    '|': '|',
    '\\{': '\\}',
    '\\lbrace': '\\rbrace',
    '\\lfloor': '\\rfloor',
    '\\lceil': '\\rceil',
  };

  const closeDelim = closeMap[openDelim];
  if (!closeDelim) return null;

  let depth = 1;
  let i = cursor;

  while (i < source.length) {
    if (source.startsWith('\\left', i)) {
      const afterLeft = source[i + 5];
      if (!/[a-zA-Z]/.test(afterLeft ?? '')) {
        depth++;
        i += 5;
        continue;
      }
    }

    if (source.startsWith('\\right', i)) {
      const afterRight = source[i + 6];
      if (!/[a-zA-Z]/.test(afterRight ?? '')) {
        depth--;
        if (depth === 0) {
          let end = skipSpaces(source, i + 6);
          if (source.startsWith(closeDelim, end)) {
            end += closeDelim.length;
          } else if (source[end] === '.' || source.startsWith('\\', end)) {
            const cmd = source.slice(end).match(/^\\([a-zA-Z]+|.)/);
            end += cmd ? cmd[0].length : 1;
          } else if (end < source.length) {
            end += 1;
          }

          return {
            openDelim,
            value: source.slice(cursor, i),
            next: end,
          };
        }
        i += 6;
        continue;
      }
    }

    i++;
  }

  return null;
}

function readLatexArgument(source, start) {
  const index = skipSpaces(source, start);

  const leftRight = readLatexLeftRight(source, index);
  if (leftRight) {
    return {
      value: leftRight.value,
      next: leftRight.next,
    };
  }

  const latexGroup = readLatexGroup(source, index);

  if (latexGroup) {
    return {
      value: latexGroup.value,
      next: latexGroup.next,
    };
  }

  return readGroupOrAtom(source, index);
}

function readSingleLatexTokenOrGroup(source, start) {
  const index = skipSpaces(source, start);

  if (index >= source.length) return null;

  if (source[index] === '{') {
    return readLatexGroup(source, index);
  }

  if (source[index] === '\\') {
    const commandMatch = source.slice(index).match(/^\\([a-zA-Z]+|.)/);
    if (!commandMatch) return null;

    return {
      value: commandMatch[0],
      next: index + commandMatch[0].length,
    };
  }

  return {
    value: source[index],
    next: index + 1,
  };
}

// ==========================================
// Integral variable inference
// ==========================================

function inferIntegrationVariable(expression) {
  const withoutCommands = String(expression)
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ');

  const identifiers = withoutCommands.match(
    /[a-zA-Z_][a-zA-Z_0-9]*/g
  ) ?? [];

  const ignored = new Set([
    'e', 'pi', 'tau', 'infinity', 'inf',
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp',
    'sqrt', 'min', 'max',
  ]);

  const candidates = identifiers.filter(
    name => !ignored.has(name)
  );

  if (candidates.includes('x')) return 'x';

  return candidates[0] ?? 'x';
}

function normalizeLatexVariable(variable) {
  if (!variable) return 'x';

  if (variable.startsWith('\\')) {
    return variable.slice(1);
  }

  return variable;
}

// ==========================================
// LaTeX bounded operators
// ==========================================

function parseLatexBoundedOperator(source, start, operator) {
  let cursor = start + operator.length + 1;

  cursor = skipSpaces(source, cursor);

  if (source[cursor] !== '_') return null;

  const lower = readLatexArgument(source, cursor + 1);

  if (!lower) return null;

  const assignment = splitTopLevelEquality(lower.value);

  if (!assignment) return null;

  const [rawVariable, rawLowerBound] = assignment;

  const variable = latexToPlotitFragment(rawVariable).trim();

  if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(variable)) {
    return null;
  }

  cursor = skipSpaces(source, lower.next);

  if (source[cursor] !== '^') return null;

  const upper = readLatexArgument(source, cursor + 1);

  if (!upper) return null;

  cursor = skipSpaces(source, upper.next);

  let bodySource = null;
  let nextCursor = source.length;

  const leftRightBody = readLatexLeftRight(source, cursor);
  if (leftRightBody && leftRightBody.openDelim === '(') {
    bodySource = leftRightBody.value;
    nextCursor = leftRightBody.next;
  } else if (source[cursor] === '(') {
    const end = findMatchingGroup(source, cursor);
    if (end !== -1) {
      bodySource = source.slice(cursor + 1, end);
      nextCursor = end + 1;
    }
  }

  if (bodySource === null) {
    bodySource = source.slice(cursor).trim();
  }

  if (!bodySource) return null;

  const lowerBound = latexToPlotitFragment(rawLowerBound).trim();
  const upperBound = latexToPlotitFragment(upper.value).trim();
  const body = latexToPlotitFragment(bodySource).trim();

  if (!lowerBound || !upperBound || !body) return null;

  const operatorName = operator === 'product'
    ? 'prod'
    : operator;

  return {
    value: `${operatorName}(${body}, ${variable}, ${lowerBound}, ${upperBound})`,
    next: nextCursor,
  };
}

// ==========================================
// LaTeX integrals
// ==========================================

function parseLatexIntegral(source, start) {
  let cursor = start + '\\int'.length;

  cursor = skipSpaces(source, cursor);

  let lower = null;
  let upper = null;

  if (source[cursor] === '_') {
    const bound = readLatexArgument(source, cursor + 1);

    if (!bound) return null;

    lower = bound.value;
    cursor = skipSpaces(source, bound.next);
  }

  if (source[cursor] === '^') {
    const bound = readLatexArgument(source, cursor + 1);

    if (!bound) return null;

    upper = bound.value;
    cursor = skipSpaces(source, bound.next);
  }

  const remaining = source.slice(cursor).trim();

  if (!remaining) return null;

  const differentialMatch = remaining.match(
    /(?:\\[,;!]\s*)?d\s*(\\[a-zA-Z]+|[a-zA-Z][a-zA-Z0-9_]*)\s*$/
  );

  let body = remaining;
  let variable;

  if (differentialMatch) {
    body = remaining.slice(0, differentialMatch.index).trim();
    variable = normalizeLatexVariable(differentialMatch[1]);
  } else {
    variable = inferIntegrationVariable(body);
  }

  if (!body) return null;

  const args = [
    latexToPlotitFragment(body),
    variable,
  ];

  if (lower !== null && upper !== null) {
    args.push(
      latexToPlotitFragment(lower),
      latexToPlotitFragment(upper)
    );
  }

  return {
    value: `integrate(${args.join(', ')})`,
    next: source.length,
  };
}

// ==========================================
// LaTeX fractions and derivatives
// ==========================================

function parseLatexFraction(source, start) {
  const numerator = readSingleLatexTokenOrGroup(
    source,
    start + '\\frac'.length
  );

  if (!numerator) return null;

  const denominator = readSingleLatexTokenOrGroup(
    source,
    numerator.next
  );

  if (!denominator) return null;

  const numeratorText = numerator.value.trim();
  const denominatorText = denominator.value.trim();

  const numeratorMatch = numeratorText.match(
    /^d(?:\s*\^\s*\{?(\d+)\}?)?$/
  );

  const denominatorMatch = denominatorText.match(
    /^d\s*([a-zA-Z])(?:\s*\^\s*\{?\d+\}?)?$/
  );

  if (numeratorMatch && denominatorMatch) {
    const order = Number(numeratorMatch[1] ?? 1);
    const variable = denominatorMatch[1];

    const bodyStart = skipSpaces(source, denominator.next);
    const leftRightBody = readLatexLeftRight(source, bodyStart);

    if (leftRightBody && leftRightBody.openDelim === '(') {
      const bodyText = latexToPlotitFragment(leftRightBody.value).trim();
      if (bodyText) {
        return {
          value: `diff(${bodyText}, ${variable}, ${order})`,
          next: leftRightBody.next,
        };
      }
    }

    if (source[bodyStart] === '(') {
      const end = findMatchingGroup(source, bodyStart);
      if (end !== -1) {
        const bodyText = latexToPlotitFragment(
          source.slice(bodyStart + 1, end)
        ).trim();
        if (bodyText) {
          return {
            value: `diff(${bodyText}, ${variable}, ${order})`,
            next: end + 1,
          };
        }
      }
    }

    const body = source.slice(bodyStart).trim();

    if (body) {
      return {
        value: `diff(${latexToPlotitFragment(body)}, ${variable}, ${order})`,
        next: source.length,
      };
    }
  }

  return {
    value: `((${latexToPlotitFragment(numerator.value)})/(${latexToPlotitFragment(denominator.value)}))`,
    next: denominator.next,
  };
}

// ==========================================
// LaTeX -> Plotit
// ==========================================

function normalizeUnicodeMath(input) {
  return String(input ?? '')
    .replace(/[π]/g, 'pi')
    .replace(/[τ]/g, 'tau')
    .replace(/[×·]/g, '*')
    .replace(/[÷⁄∕／]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/[≤]/g, '<=')
    .replace(/[≥]/g, '>=')
    .replace(/[≠]/g, '!=')
    .replace(/\u2061/g, '');
}

function latexToPlotitFragment(input) {
  const source = normalizeUnicodeMath(input);

  let result = '';
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (char === '\\') {
      if (source.startsWith('\\left', index) && !/[a-zA-Z]/.test(source[index + 5] ?? '')) {
        const leftRight = readLatexLeftRight(source, index);
        if (leftRight) {
          const inner = latexToPlotitFragment(leftRight.value);
          if (leftRight.openDelim === '|') {
            result += `abs(${inner})`;
          } else if (leftRight.openDelim === '\\lfloor') {
            result += `floor(${inner})`;
          } else if (leftRight.openDelim === '\\lceil') {
            result += `ceil(${inner})`;
          } else if (leftRight.openDelim === '[') {
            result += `[${inner}]`;
          } else {
            result += `(${inner})`;
          }
          index = leftRight.next;
          continue;
        }
      }

      const commandMatch = source.slice(index).match(
        /^\\([a-zA-Z]+|.)/
      );

      if (!commandMatch) {
        index++;
        continue;
      }

      const command = commandMatch[1];
      const commandLength = commandMatch[0].length;

      if (command === 'left' || command === 'right') {
        index += commandLength;
        continue;
      }

      if (command === 'placeholder') {
        let cursor = skipSpaces(source, index + commandLength);
        if (source[cursor] === '[') {
          const end = findMatchingGroup(source, cursor);
          if (end !== -1) cursor = skipSpaces(source, end + 1);
        }
        const group = readLatexGroup(source, cursor);
        index = group ? group.next : index + commandLength;
        continue;
      }

      if (
        command === 'coloneq' ||
        command === 'coloneqq' ||
        command === 'eqcolon'
      ) {
        result += ':=';
        index += commandLength;
        continue;
      }

      if (command === 'sum' || command === 'prod') {
        const parsed = parseLatexBoundedOperator(
          source,
          index,
          command === 'sum' ? 'sum' : 'product'
        );

        if (parsed) {
          result += parsed.value;
          index = parsed.next;
          continue;
        }

        result += command === 'sum' ? 'sum' : 'prod';
        index += commandLength;
        continue;
      }

      if (command === 'int') {
        const parsed = parseLatexIntegral(source, index);

        if (parsed) {
          result += parsed.value;
          index = parsed.next;
          continue;
        }

        result += 'int';
        index += commandLength;
        continue;
      }

      if (command === 'frac' || command === 'dfrac' || command === 'tfrac') {
        const parsed = parseLatexFraction(
          source.slice(0, index) + '\\frac' + source.slice(index + commandLength),
          index
        );

        if (parsed) {
          const delta = commandLength - '\\frac'.length;
          result += parsed.value;
          index = parsed.next + delta;
          continue;
        }

        index += commandLength;
        continue;
      }

      if (command === 'sqrt') {
        const argument = readSingleLatexTokenOrGroup(
          source,
          index + commandLength
        );

        if (argument) {
          result += `sqrt(${latexToPlotitFragment(argument.value)})`;
          index = argument.next;
          continue;
        }

        result += 'sqrt';
        index += commandLength;
        continue;
      }

      if (command === 'log') {
        const afterLog = skipSpaces(source, index + commandLength);
        if (source[afterLog] === '_') {
          const base = readSingleLatexTokenOrGroup(source, afterLog + 1);
          if (base) {
            const arg = readLatexArgument(source, base.next);
            if (arg) {
              result += `log(${latexToPlotitFragment(arg.value)}, ${latexToPlotitFragment(base.value)})`;
              index = arg.next;
              continue;
            }
          }
        }
      }

      if (
        command === 'operatorname' ||
        command === 'mathrm' ||
        command === 'text' ||
        command === 'mathit' ||
        command === 'textrm'
      ) {
        const argument = readLatexGroup(
          source,
          index + commandLength
        );

        if (argument) {
          result += ` ${latexToPlotitFragment(argument.value)}`;
          index = argument.next;
          continue;
        }

        index += commandLength;
        continue;
      }

      const commandMap = {
        cdot: '*',
        times: '*',
        div: '/',
        bmod: '%',

        pi: 'pi ',
        tau: 'tau ',
        alpha: 'alpha ',
        beta: 'beta ',
        gamma: 'gamma ',
        delta: 'delta ',
        theta: 'theta ',
        lambda: 'lambda ',
        mu: 'mu ',
        sigma: 'sigma ',
        omega: 'omega ',
        phi: 'phi ',
        psi: 'psi ',
        infinity: 'infinity ',

        sin: 'sin ',
        cos: 'cos ',
        tan: 'tan ',
        arcsin: 'asin ',
        arccos: 'acos ',
        arctan: 'atan ',
        sinh: 'sinh ',
        cosh: 'cosh ',
        tanh: 'tanh ',
        ln: 'ln ',
        log: 'log ',
        exp: 'exp ',
        min: 'min ',
        max: 'max ',

        le: '<=',
        leq: '<=',
        ge: '>=',
        geq: '>=',
        ne: '!=',
        neq: '!=',

        lfloor: 'floor(',
        rfloor: ')',
        lceil: 'ceil(',
        rceil: ')',

        ',': ' ',
        ';': ' ',
        ':': ' ',
        ' ': ' ',
        '!': '',
        quad: ' ',
        qquad: ' ',
        ldots: '...',
        cdots: '...',
      };

      if (Object.prototype.hasOwnProperty.call(commandMap, command)) {
        result += commandMap[command];
      } else {
        result += command;
      }

      index += commandLength;
      continue;
    }

    // Superscripts

    if (char === '^') {
      const group = readLatexGroup(source, index + 1);

      if (group) {
        result += `^(${latexToPlotitFragment(group.value)})`;
        index = group.next;
        continue;
      }

      result += '^';
      index++;
      continue;
    }

    // Subscripts

    if (char === '_') {
      const group = readLatexGroup(source, index + 1);

      if (group) {
        result += `[${latexToPlotitFragment(group.value)}]`;
        index = group.next;
        continue;
      }

      const atom = readGroupOrAtom(source, index + 1);

      if (atom) {
        result += `[${latexToPlotitFragment(atom.value)}]`;
        index = atom.next;
        continue;
      }

      result += '_';
      index++;
      continue;
    }

    // Ordinary groups

    if (char === '{') {
      const group = readLatexGroup(source, index);

      if (group) {
        result += `(${latexToPlotitFragment(group.value)})`;
        index = group.next;
        continue;
      }
    }

    result += char;
    index++;
  }

  return result;
}

export function latexToPlotit(latex) {
  const converted = latexToPlotitFragment(latex).trim();

  const assignmentIndex = converted.indexOf(':=');

  if (assignmentIndex !== -1) {
    const left = converted.slice(0, assignmentIndex);
    const right = converted.slice(assignmentIndex + 2);

    return `${insertImplicitMultiplication(left)}:=${insertImplicitMultiplication(right)}`;
  }

  return insertImplicitMultiplication(converted);
}

// ==========================================
// ASCIIMath bounded operators
// ==========================================

function parseFiniteOperator(source, start) {
  const match = /^(sum|prod|product)(?=_)/.exec(
    source.slice(start)
  );

  if (!match) return null;

  const operator = match[1] === 'sum'
    ? 'sum'
    : 'prod';

  let cursor = start + match[0].length;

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

  if (source[cursor] !== '^') return null;

  cursor++;

  const upper = readGroupOrAtom(source, cursor);

  if (!upper) return null;

  cursor = skipSpaces(source, upper.next);

  let body;

  if (CLOSING[source[cursor]]) {
    const groupedBody = readGroupOrAtom(source, cursor);

    if (!groupedBody) return null;

    body = groupedBody.value;
    cursor = groupedBody.next;
  } else {
    body = source.slice(cursor).trim();
    cursor = source.length;
  }

  if (!body) return null;

  return {
    value: `${operator}(${asciiMathToPlotit(body)}, ${variable}, ${asciiMathToPlotit(lowerBound)}, ${asciiMathToPlotit(upper.value)})`,
    next: cursor,
  };
}

// ==========================================
// ASCIIMath integrals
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
// ASCIIMath derivatives
// ==========================================

function parseDerivative(source, start) {
  const remaining = source.slice(start);

  const pattern =
    /^\s*\(*\s*d(?:\s*\^\s*\{?(\d+)\}?)?\s*\)*\s*\/\s*\(*\s*d\s*([a-zA-Z])(?:\s*\^\s*\{?\d+\}?)?\s*\)*\s*/;

  const match = remaining.match(pattern);

  if (!match) return null;

  const cursor = start + match[0].length;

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

export function insertImplicitMultiplication(source) {
  const tokens = source.match(
    /(?:\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|:=|!=|<=|>=|[=:]|[+\-*/%^!(),[\]<>])/g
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

export function asciiMathToPlotit(input) {
  const source = normalizeUnicodeMath(input).trim();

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
