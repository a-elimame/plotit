import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import {
    Settings,
    Undo2,
    Redo2,
    X,
    Trash2,
    Plus,
} from 'lucide-react';

import 'mathlive';

import Lexer from '../../engine/lexer/Lexer.ts';
import Workspace from '../../engine/environment/Workspace.ts';
import Compiler from '../../engine/compiler/Compiler.ts';

import './calculator.css';

const COLORS = [
    '#579BFF',
    '#E36C78',
    '#42B994',
    '#AD82E8',
    '#D99B38',
    '#35B8B0',
];

const RESERVED_PARAMETER_NAMES = new Set([
    'pi',
    'e',
    'tau',
    'x',
    'ans',
    'sin',
    'cos',
    'tan',
    'asin',
    'acos',
    'atan',
    'sinh',
    'cosh',
    'tanh',
    'sqrt',
    'abs',
    'exp',
    'ln',
    'log',
    'log10',
    'floor',
    'ceil',
    'round',
    'min',
    'max',
    'pow',
    'diff',
    'integrate',
    'sum',
    'prod',
    'product',
]);

const MAIN_SCIENTIFIC_KEYS = [
    [
        { label: 'a²', value: '^2' },
        { label: 'aᵇ', value: '^(' },
        { label: '|a|', value: 'abs(' },
    ],
    [
        { label: '√', value: 'sqrt(' },
        { label: 'ⁿ√', value: '^(1/' },
        { label: 'π', value: 'pi' },
    ],
    [
        { label: 'sin', value: 'sin(', type: 'function' },
        { label: 'cos', value: 'cos(', type: 'function' },
        { label: 'tan', value: 'tan(', type: 'function' },
    ],
    [
        { label: '(', value: '(' },
        { label: ')', value: ')' },
        { label: ',', value: ',' },
    ],
];

const NUMBER_KEYS = [
    [
        { label: '7', value: '7', type: 'number' },
        { label: '8', value: '8', type: 'number' },
        { label: '9', value: '9', type: 'number' },
        { label: '÷', value: '/', type: 'operator' },
    ],
    [
        { label: '4', value: '4', type: 'number' },
        { label: '5', value: '5', type: 'number' },
        { label: '6', value: '6', type: 'number' },
        { label: '×', value: '*', type: 'operator' },
    ],
    [
        { label: '1', value: '1', type: 'number' },
        { label: '2', value: '2', type: 'number' },
        { label: '3', value: '3', type: 'number' },
        { label: '−', value: '-', type: 'operator' },
    ],
    [
        { label: '0', value: '0', type: 'number' },
        { label: '.', value: '.', type: 'number' },
        { label: 'ans', value: 'ans', type: 'function' },
        { label: '+', value: '+', type: 'operator' },
    ],
];

const ALPHABET_KEYS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
    ['pi', 'theta', 'alpha', 'beta', 'e'],
];

const FUNCTION_KEYS = [
    [
        { label: 'asin', value: 'asin(' },
        { label: 'acos', value: 'acos(' },
        { label: 'atan', value: 'atan(' },
    ],
    [
        { label: 'sinh', value: 'sinh(' },
        { label: 'cosh', value: 'cosh(' },
        { label: 'tanh', value: 'tanh(' },
    ],
    [
        { label: 'ln', value: 'ln(' },
        { label: 'log', value: 'log(' },
        { label: 'exp', value: 'exp(' },
    ],
    [
        { label: 'floor', value: 'floor(' },
        { label: 'ceil', value: 'ceil(' },
        { label: 'abs', value: 'abs(' },
    ],
    [
        { label: 'min', value: 'min(' },
        { label: 'max', value: 'max(' },
        { label: '!', value: '!' },
    ],
    [
        { label: 'nCr', value: 'nCr(' },
        { label: 'nPr', value: 'nPr(' },
        { label: '√', value: 'sqrt(' },
    ],
];

const LATEX_TEMPLATES = {
    '^2': '^{2}',
    '^(': '^{\\placeholder{}}',
    '^(1/': '^{\\frac{1}{\\placeholder{}}}',
    'pi': '\\pi',
    'theta': '\\theta',
    'alpha': '\\alpha',
    'beta': '\\beta',
    'ans': '\\operatorname{ans}',
    'sqrt(': '\\sqrt{\\placeholder{}}',
    'abs(': '\\operatorname{abs}\\left(\\placeholder{}\\right)',
    'sin(': '\\sin\\left(\\placeholder{}\\right)',
    'cos(': '\\cos\\left(\\placeholder{}\\right)',
    'tan(': '\\tan\\left(\\placeholder{}\\right)',
    'asin(': '\\arcsin\\left(\\placeholder{}\\right)',
    'acos(': '\\arccos\\left(\\placeholder{}\\right)',
    'atan(': '\\arctan\\left(\\placeholder{}\\right)',
    'sinh(': '\\sinh\\left(\\placeholder{}\\right)',
    'cosh(': '\\cosh\\left(\\placeholder{}\\right)',
    'tanh(': '\\tanh\\left(\\placeholder{}\\right)',
    'ln(': '\\ln\\left(\\placeholder{}\\right)',
    'log(': '\\log\\left(\\placeholder{}\\right)',
    'exp(': '\\exp\\left(\\placeholder{}\\right)',
    'floor(': '\\operatorname{floor}\\left(\\placeholder{}\\right)',
    'ceil(': '\\operatorname{ceil}\\left(\\placeholder{}\\right)',
    'min(': '\\min\\left(\\placeholder{},\\placeholder{}\\right)',
    'max(': '\\max\\left(\\placeholder{},\\placeholder{}\\right)',
    'nCr(': '\\operatorname{nCr}\\left(\\placeholder{},\\placeholder{}\\right)',
    'nPr(': '\\operatorname{nPr}\\left(\\placeholder{},\\placeholder{}\\right)',
};

function formatNumber(value) {
    if (typeof value !== 'number') return String(value);
    if (Number.isNaN(value)) return 'NaN';

    if (!Number.isFinite(value)) {
        return value > 0 ? 'Infinity' : '-Infinity';
    }

    if (Object.is(value, -0) || value === 0) return '0';

    return Number(value.toPrecision(12)).toString();
}

function formatResult(value) {
    if (typeof value === 'boolean') {
        return value ? 'True' : 'False';
    }

    return formatNumber(value);
}

function getColor(id) {
    return COLORS[(id - 1) % COLORS.length];
}

function normalizeMathExpression(expression) {
    return expression
        .replace(/×/g, '*')
        .replace(/[⋅·]/g, '*')
        .replace(/÷/g, '/')
        .replace(/[−–]/g, '-')
        .replace(/π/g, 'pi')
        .replace(/θ/g, 'theta')
        .replace(/α/g, 'alpha')
        .replace(/β/g, 'beta')
        .replace(/\barcsin\b/gi, 'asin')
        .replace(/\barccos\b/gi, 'acos')
        .replace(/\barctan\b/gi, 'atan')
        .replace(/\bn\s*c\s*r\s*\(/gi, 'nCr(')
        .replace(/\bn\s*p\s*r\s*\(/gi, 'nPr(')
        .trim();
}

function findClosingParenthesis(source, start) {
    let depth = 0;

    for (let i = start; i < source.length; i++) {
        if (source[i] === '(') {
            depth++;
        } else if (source[i] === ')') {
            depth--;

            if (depth === 0) return i;
        }
    }

    return -1;
}

function splitArguments(source) {
    const result = [];
    let depth = 0;
    let start = 0;

    for (let i = 0; i < source.length; i++) {
        const char = source[i];

        if (char === '(' || char === '[') {
            depth++;
        } else if (char === ')' || char === ']') {
            depth--;
        } else if (char === ',' && depth === 0) {
            result.push(source.slice(start, i).trim());
            start = i + 1;
        }
    }

    result.push(source.slice(start).trim());

    return result;
}

function expandCombinatorics(source) {
    let result = '';
    let index = 0;

    while (index < source.length) {
        const match = source.slice(index).match(/^(nCr|nPr)\s*\(/);

        if (!match) {
            result += source[index];
            index++;
            continue;
        }

        const name = match[1];
        const opening = index + match[0].length - 1;
        const closing = findClosingParenthesis(source, opening);

        if (closing === -1) {
            result += source.slice(index);
            break;
        }

        const args = splitArguments(
            source.slice(opening + 1, closing)
        );

        if (args.length !== 2 || !args[0] || !args[1]) {
            result += source.slice(index, closing + 1);
            index = closing + 1;
            continue;
        }

        const n = `(${expandCombinatorics(args[0])})`;
        const r = `(${expandCombinatorics(args[1])})`;

        if (name === 'nCr') {
            result += `(${n}!)/((${r}!)*(${n}-${r})!)`;
        } else {
            result += `(${n}!)/(${n}-${r})!`;
        }

        index = closing + 1;
    }

    return result;
}

function transformAngleCalls(source, degrees) {
    if (!degrees) return source;

    const forward = new Set(['sin', 'cos', 'tan']);
    const inverse = new Set(['asin', 'acos', 'atan']);

    const functions = new Set([
        ...forward,
        ...inverse,
        'sinh',
        'cosh',
        'tanh',
        'ln',
        'log',
        'exp',
        'sqrt',
        'abs',
        'floor',
        'ceil',
        'min',
        'max',
    ]);

    let result = '';
    let index = 0;

    while (index < source.length) {
        const match = source.slice(index).match(/^[a-zA-Z_][a-zA-Z_0-9]*/);

        if (!match) {
            result += source[index];
            index++;
            continue;
        }

        const name = match[0];
        const nameEnd = index + name.length;
        let opening = nameEnd;

        while (/\s/.test(source[opening] ?? '')) {
            opening++;
        }

        if (!functions.has(name) || source[opening] !== '(') {
            result += name;
            index = nameEnd;
            continue;
        }

        const closing = findClosingParenthesis(source, opening);

        if (closing === -1) {
            result += name;
            index = nameEnd;
            continue;
        }

        const argument = transformAngleCalls(
            source.slice(opening + 1, closing),
            degrees
        );

        if (forward.has(name)) {
            result += `${name}((${argument})*pi/180)`;
        } else if (inverse.has(name)) {
            result += `((${name}(${argument}))*180/pi)`;
        } else {
            result += `${name}(${argument})`;
        }

        index = closing + 1;
    }

    return result;
}

function evaluateExpression(
    source,
    compiler,
    angleMode,
    previousAnswer
) {
    if (!source.trim()) {
        return {
            status: 'empty',
            result: null,
            error: null,
        };
    }

    try {
        let prepared = expandCombinatorics(source);

        if (
            previousAnswer !== null &&
            Number.isFinite(previousAnswer)
        ) {
            prepared = prepared.replace(
                /\bans\b/g,
                `(${formatNumber(previousAnswer)})`
            );
        } else if (/\bans\b/.test(prepared)) {
            return {
                status: 'invalid',
                result: null,
                error: 'No previous result is available for ans.',
            };
        }

        prepared = transformAngleCalls(
            prepared,
            angleMode === 'DEG'
        );

        const compilation = compiler.compile(prepared);

        if (!compilation.success) {
            return {
                status: 'invalid',
                result: null,
                error:
                    compilation.diagnostics[0]?.message ??
                    'Invalid expression.',
            };
        }

        const statements = compilation.ast?.body;

        if (
            !statements ||
            statements.length !== 1 ||
            statements[0]?.kind !== 'ExpressionStatement'
        ) {
            return {
                status: 'invalid',
                result: null,
                error: 'Enter a single numerical expression.',
            };
        }

        const execution = compiler.execute(compilation);

        if (!execution.success) {
            return {
                status: 'invalid',
                result: null,
                error:
                    execution.diagnostics[0]?.message ??
                    'Evaluation failed.',
            };
        }

        const result = execution.value;

        if (
            typeof result !== 'number' &&
            typeof result !== 'boolean'
        ) {
            return {
                status: 'invalid',
                result: null,
                error: 'Expression does not return a numerical result.',
            };
        }

        if (typeof result === 'number' && Number.isNaN(result)) {
            return {
                status: 'invalid',
                result: null,
                error: 'The result is not a real number.',
            };
        }

        return {
            status: 'valid',
            result,
            error: null,
        };
    } catch (error) {
        return {
            status: 'invalid',
            result: null,
            error: error?.message ?? 'Evaluation failed.',
        };
    }
}

export default function Calculator() {
    const compiler = useMemo(() => {
        const lexer = new Lexer();
        const workspace = new Workspace({
            allowImplicitParameters: false,
        });

        const instance = new Compiler(lexer, workspace);
        instance.setAllowImplicitParameters(false);

        return instance;
    }, []);

    const workspace = compiler.getWorkspace();

    const [entries, setEntries] = useState([]);
    const [draft, setDraft] = useState('');
    const [draftIncomplete, setDraftIncomplete] = useState(false);
    const [nextId, setNextId] = useState(1);
    const [angleMode, setAngleMode] = useState('DEG');
    const [activeTab, setActiveTab] = useState('main');

    const [parameters, setParameters] = useState([]);
    const [parameterRevision, setParameterRevision] = useState(0);

    const [settingsOpen, setSettingsOpen] = useState(false);
    const [parameterName, setParameterName] = useState('');
    const [parameterValue, setParameterValue] = useState('1');
    const [parameterError, setParameterError] = useState('');

    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);

    const inputRef = useRef(null);

    const syncDraftFromMathField = useCallback((field) => {
        if (!field) return;

        const latex = field.getValue('latex');
        const asciiMath = field.getValue('ascii-math');

        setDraft(normalizeMathExpression(asciiMath));
        setDraftIncomplete(/\\placeholder\b/.test(latex));
    }, []);

    useEffect(() => {
        const field = inputRef.current;

        if (!field) return undefined;

        field.defaultMode = 'math';
        field.mathVirtualKeyboardPolicy = 'manual';
        field.smartFence = true;
        field.smartSuperscript = true;
        field.placeholder = 'Type...';
        field.inlineShortcuts = {
            ...field.inlineShortcuts,
            pi: '\\pi',
            theta: '\\theta',
            alpha: '\\alpha',
            beta: '\\beta',
            sin: '\\sin',
            cos: '\\cos',
            tan: '\\tan',
            asin: '\\arcsin',
            acos: '\\arccos',
            atan: '\\arctan',
            sinh: '\\sinh',
            cosh: '\\cosh',
            tanh: '\\tanh',
            sqrt: '\\sqrt',
            ln: '\\ln',
            log: '\\log',
        };

        const handleMathInput = () => {
            syncDraftFromMathField(field);
        };

        field.addEventListener('input', handleMathInput);

        return () => {
            field.removeEventListener('input', handleMathInput);
        };
    }, [syncDraftFromMathField]);

    const createSnapshot = () => ({
        entries: entries.map(entry => ({ ...entry })),
        draft,
        draftIncomplete,
        mathLatex: inputRef.current?.value ?? '',
    });

    const restoreSnapshot = snapshot => {
        setEntries(snapshot.entries.map(entry => ({ ...entry })));
        setDraft(snapshot.draft ?? '');
        setDraftIncomplete(snapshot.draftIncomplete ?? false);

        const field = inputRef.current;

        if (field) {
            field.setValue(snapshot.mathLatex ?? '', {
                silenceNotifications: true,
            });
        }

        requestAnimationFrame(() => field?.focus());
    };

    const saveSnapshot = useCallback(() => {
        setPast(previous => [
            ...previous,
            {
                entries: entries.map(entry => ({ ...entry })),
                draft,
                draftIncomplete,
                mathLatex: inputRef.current?.value ?? '',
            },
        ]);

        setFuture([]);
    }, [entries, draft, draftIncomplete]);

    const undo = () => {
        if (past.length === 0) return;

        const previous = past[past.length - 1];

        setFuture(current => [
            ...current,
            createSnapshot(),
        ]);

        restoreSnapshot(previous);
        setPast(current => current.slice(0, -1));
    };

    const redo = () => {
        if (future.length === 0) return;

        const next = future[future.length - 1];

        setPast(current => [
            ...current,
            createSnapshot(),
        ]);

        restoreSnapshot(next);
        setFuture(current => current.slice(0, -1));
    };

    const evaluatedEntries = useMemo(() => {
        let previousAnswer = null;

        return entries.map(entry => {
            const evaluation = evaluateExpression(
                entry.value,
                compiler,
                angleMode,
                previousAnswer
            );

            if (
                evaluation.status === 'valid' &&
                typeof evaluation.result === 'number' &&
                Number.isFinite(evaluation.result)
            ) {
                previousAnswer = evaluation.result;
            }

            return {
                ...entry,
                ...evaluation,
            };
        });
    }, [entries, compiler, angleMode, parameterRevision]);

    const previousAnswer = useMemo(() => {
        for (let i = evaluatedEntries.length - 1; i >= 0; i--) {
            const entry = evaluatedEntries[i];

            if (
                entry.status === 'valid' &&
                typeof entry.result === 'number' &&
                Number.isFinite(entry.result)
            ) {
                return entry.result;
            }
        }

        return null;
    }, [evaluatedEntries]);

    const activeEvaluation = useMemo(() => {
        return evaluateExpression(
            draft,
            compiler,
            angleMode,
            previousAnswer
        );
    }, [draft, compiler, angleMode, previousAnswer, parameterRevision]);

    const commitExpression = () => {
        if (!draft.trim() || draftIncomplete) return;

        saveSnapshot();

        setEntries(previous => [
            ...previous,
            {
                id: nextId,
                value: draft.trim(),
            },
        ]);

        setNextId(previous => previous + 1);
        setDraft('');
        setDraftIncomplete(false);

        inputRef.current?.setValue('', {
            silenceNotifications: true,
        });

        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const deleteExpression = id => {
        saveSnapshot();

        setEntries(previous =>
            previous.filter(entry => entry.id !== id)
        );
    };

    const updateHistoryExpression = (id, value) => {
        setEntries(previous =>
            previous.map(entry =>
                entry.id === id
                    ? { ...entry, value }
                    : entry
            )
        );
    };

    const clearAll = () => {
        if (entries.length === 0 && !draft) return;

        saveSnapshot();
        setEntries([]);
        setDraft('');
        setDraftIncomplete(false);

        inputRef.current?.setValue('', {
            silenceNotifications: true,
        });

        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const insertText = (text) => {
        const field = inputRef.current;

        if (!field) {
            setDraft(previous => previous + text);
            return;
        }

        const latex = LATEX_TEMPLATES[text] ?? text;
        const hasPlaceholder = latex.includes('\\placeholder');

        field.focus();
        field.insert(latex, {
            format: 'latex',
            selectionMode: hasPlaceholder ? 'placeholder' : 'after',
            focus: true,
        });

        syncDraftFromMathField(field);
    };

    const insertPreviousAnswer = () => {
        if (previousAnswer === null) return;

        insertText(formatNumber(previousAnswer));
    };

    const moveCursor = direction => {
        const field = inputRef.current;

        if (!field) return;

        field.focus();
        field.executeCommand(
            direction === 'left'
                ? 'move-to-previous-char'
                : 'move-to-next-char'
        );
    };

    const backspace = () => {
        const field = inputRef.current;

        if (!field) return;

        field.focus();
        field.executeCommand('delete-backward');
    };

    const handleInputKeyDown = event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            commitExpression();
        } else if (
            event.ctrlKey &&
            event.key.toLowerCase() === 'z'
        ) {
            event.preventDefault();
            undo();
        } else if (
            event.ctrlKey &&
            event.key.toLowerCase() === 'y'
        ) {
            event.preventDefault();
            redo();
        }
    };

    const addParameter = () => {
        const name = parameterName.trim();
        const value = Number(parameterValue);

        if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(name)) {
            setParameterError('Enter a valid variable name.');
            return;
        }

        if (!Number.isFinite(value)) {
            setParameterError('Enter a valid numerical value.');
            return;
        }

        if (
            RESERVED_PARAMETER_NAMES.has(name) ||
            workspace.hasSymbol(name) ||
            workspace.parameterStore.has(name)
        ) {
            setParameterError(`${name} is already defined or reserved.`);
            return;
        }

        const radius = Math.max(10, Math.abs(value));
        const min = value - radius;
        const max = value + radius;
        const step = (max - min) / 200;

        if (
            !Number.isFinite(min) ||
            !Number.isFinite(max) ||
            !Number.isFinite(step) ||
            min >= max
        ) {
            setParameterError('The selected value is too large for a parameter range.');
            return;
        }

        try {
            workspace.parameterStore.register(name, {
                value,
                defaultValue: value,
                min,
                max,
                step,
            });

            workspace.symbolTable.set(name, {
                kind: 'parameter',
                defaultValue: value,
                mutable: true,
                builtin: false,
            });

            setParameters(previous => [
                ...previous,
                {
                    name,
                    value,
                    min,
                    max,
                    step,
                },
            ]);

            setParameterRevision(previous => previous + 1);
            setParameterName('');
            setParameterValue('1');
            setParameterError('');
            setSettingsOpen(false);

            requestAnimationFrame(() => inputRef.current?.focus());
        } catch (error) {
            setParameterError(error?.message ?? 'Could not add this parameter.');
        }
    };

    const updateParameter = (name, value) => {
        const updated = workspace.setParameterValue(name, value);

        if (!updated) return;

        const normalizedValue = workspace.getParameterValue(name) ?? value;

        setParameters(previous =>
            previous.map(parameter =>
                parameter.name === name
                    ? { ...parameter, value: normalizedValue }
                    : parameter
            )
        );

        setParameterRevision(previous => previous + 1);
    };

    const removeParameter = name => {
        const symbol = workspace.getSymbol(name);

        if (!symbol || symbol.kind !== 'parameter') return;

        workspace.removeSymbol(name);

        setParameters(previous =>
            previous.filter(parameter => parameter.name !== name)
        );

        setParameterRevision(previous => previous + 1);
    };

    const handleKey = key => {
        if (key.value === 'ans') {
            insertPreviousAnswer();
            return;
        }

        insertText(key.value);
    };

    const handleTemplateKey = () => {
        insertText('\\frac{\\placeholder{}}{\\placeholder{}}');
    };

    const renderMainKeys = () => (
        <div className="calc-scientific-grid">
            {MAIN_SCIENTIFIC_KEYS.flat().map((key, index) => (
                <button
                    key={`${key.label}-${index}`}
                    type="button"
                    className={`calc-key ${key.type ?? 'function'}`}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => handleKey(key)}
                >
                    {key.label}
                </button>
            ))}
        </div>
    );

    const renderAlphabetKeys = () => (
        <div className="calc-alphabet">
            {ALPHABET_KEYS.map((row, rowIndex) => (
                <div className="calc-alphabet-row" key={rowIndex}>
                    {row.map(key => (
                        <button
                            key={key}
                            type="button"
                            className="calc-key"
                            onMouseDown={event => event.preventDefault()}
                            onClick={() => insertText(key)}
                        >
                            {key}
                        </button>
                    ))}
                </div>
            ))}
        </div>
    );

    const renderFunctionKeys = () => (
        <div className="calc-functions-grid">
            {FUNCTION_KEYS.flat().map((key, index) => (
                <button
                    key={`${key.label}-${index}`}
                    type="button"
                    className="calc-key function"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => handleKey(key)}
                >
                    {key.label}
                </button>
            ))}
        </div>
    );

    return (
        <div
            className="plotit-scientific-calculator"
            style={{
                '--calc-accent': '#76c573',
                '--calc-green': '#76c573',
                '--calc-green-dark': '#76c573',
                '--calc-blue': '#76c573',
            }}
        >
            <div className="calc-shell">
                {evaluatedEntries.length > 0 && (
                    <div className="calc-history">
                        {evaluatedEntries.map((entry, index) => (
                            <div
                                key={entry.id}
                                className="calc-history-row"
                                style={{
                                    '--expression-accent': getColor(entry.id),
                                }}
                            >
                                <span className="calc-history-index">
                                    {index + 1}
                                </span>

                                <input
                                    className="calc-history-input"
                                    value={entry.value}
                                    onChange={event =>
                                        updateHistoryExpression(
                                            entry.id,
                                            event.target.value
                                        )
                                    }
                                    aria-label={`Previous expression ${index + 1}`}
                                />

                                <div
                                    className={`calc-history-result ${entry.status === 'invalid' ? 'invalid' : ''
                                        }`}
                                >
                                    {entry.status === 'valid'
                                        ? formatResult(entry.result)
                                        : entry.status === 'invalid'
                                            ? 'Error'
                                            : ''}
                                </div>

                                <button
                                    type="button"
                                    className="calc-history-delete"
                                    title="Delete expression"
                                    aria-label="Delete expression"
                                    onClick={() => deleteExpression(entry.id)}
                                >
                                    <X size={14} />
                                </button>

                                {entry.status === 'invalid' && (
                                    <div className="calc-history-error">
                                        {entry.error}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                <div
                    className="calc-active"
                    style={{ gridTemplateColumns: '25px minmax(0, 1fr) auto 34px' }}
                >
                    <span className="calc-active-index">
                        {evaluatedEntries.length + 1}
                    </span>

                    <math-field
                        ref={inputRef}
                        className="calc-active-input"
                        aria-label="Current mathematical expression"
                        onKeyDown={handleInputKeyDown}
                    />

                    <output
                        className={`calc-active-result ${activeEvaluation.status === 'invalid' ? 'invalid' : ''
                            }`}
                        title={activeEvaluation.error ?? ''}
                    >
                        {draftIncomplete
                            ? ''
                            : activeEvaluation.status === 'valid'
                                ? formatResult(activeEvaluation.result)
                                : activeEvaluation.status === 'invalid'
                                    ? 'Error'
                                    : ''}
                    </output>

                    <button
                        type="button"
                        className="calc-active-add"
                        onMouseDown={event => event.preventDefault()}
                        onClick={commitExpression}
                        disabled={!draft.trim() || draftIncomplete}
                        title="Add expression (Enter)"
                        aria-label="Add expression"
                    >
                        <Plus size={18} strokeWidth={2.5} />
                    </button>
                </div>

                <div className="calc-toolbar">
                    <div className="calc-tabs">
                        {['main', 'abc', 'func'].map(tab => (
                            <button
                                key={tab}
                                type="button"
                                className={`calc-tab ${activeTab === tab ? 'active' : ''
                                    }`}
                                style={activeTab === tab ? { color: '#76c573' } : undefined}
                                onClick={() => {
                                    setActiveTab(tab);
                                    inputRef.current?.focus();
                                }}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>

                    <div className="calc-toolbar-center">
                        <div className="calc-angle-toggle">
                            <button
                                type="button"
                                className={angleMode === 'RAD' ? 'active' : ''}
                                style={angleMode === 'RAD' ? {
                                    background: '#76c573',
                                    color: '#fff',
                                    boxShadow: 'inset 0 0 0 1px #65b862',
                                } : undefined}
                                onClick={() => setAngleMode('RAD')}
                            >
                                RAD
                            </button>

                            <button
                                type="button"
                                className={angleMode === 'DEG' ? 'active' : ''}
                                style={angleMode === 'DEG' ? {
                                    background: '#76c573',
                                    color: '#fff',
                                    boxShadow: 'inset 0 0 0 1px #65b862',
                                } : undefined}
                                onClick={() => setAngleMode('DEG')}
                            >
                                DEG
                            </button>
                        </div>

                        <button
                            type="button"
                            className="calc-toolbar-action"
                            title="Undo"
                            aria-label="Undo"
                            disabled={past.length === 0}
                            onClick={undo}
                        >
                            <Undo2 size={17} />
                        </button>

                        <button
                            type="button"
                            className="calc-toolbar-action"
                            title="Redo"
                            aria-label="Redo"
                            disabled={future.length === 0}
                            onClick={redo}
                        >
                            <Redo2 size={17} />
                        </button>

                        <button
                            type="button"
                            className="calc-toolbar-action calc-clear"
                            onClick={clearAll}
                        >
                            clear all
                        </button>
                    </div>

                    <button
                        type="button"
                        className={`calc-settings-trigger ${settingsOpen ? 'active' : ''
                            }`}
                        title="Parameters and settings"
                        aria-label="Parameters and settings"
                        aria-expanded={settingsOpen}
                        onClick={() => setSettingsOpen(previous => !previous)}
                    >
                        <Settings size={18} />
                    </button>

                    {settingsOpen && (
                        <div className="calc-settings-popover">
                            <h3 className="calc-settings-title">
                                Parameters
                            </h3>

                            <div className="calc-parameter-form">
                                <input
                                    type="text"
                                    value={parameterName}
                                    placeholder="Variable name"
                                    onChange={event => {
                                        setParameterName(event.target.value);
                                        setParameterError('');
                                    }}
                                />

                                <input
                                    type="number"
                                    step="any"
                                    value={parameterValue}
                                    placeholder="Initial value"
                                    onChange={event =>
                                        setParameterValue(event.target.value)
                                    }
                                />

                                {parameterError && (
                                    <div className="calc-parameter-error">
                                        {parameterError}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    className="calc-parameter-add"
                                    onClick={addParameter}
                                >
                                    Add parameter
                                </button>
                            </div>

                            {parameters.map(parameter => (
                                <div
                                    key={parameter.name}
                                    className="calc-parameter"
                                >
                                    <div className="calc-parameter-heading">
                                        <span className="calc-parameter-name">
                                            {parameter.name}
                                        </span>

                                        <div className="calc-parameter-value-controls">
                                            <output className="calc-parameter-value">
                                                {formatNumber(parameter.value)}
                                            </output>

                                            <button
                                                type="button"
                                                className="calc-parameter-delete"
                                                title={`Remove ${parameter.name}`}
                                                aria-label={`Remove ${parameter.name}`}
                                                onClick={() =>
                                                    removeParameter(parameter.name)
                                                }
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    <input
                                        type="range"
                                        min={parameter.min}
                                        max={parameter.max}
                                        step={parameter.step}
                                        value={parameter.value}
                                        onChange={event =>
                                            updateParameter(
                                                parameter.name,
                                                Number(event.target.value)
                                            )
                                        }
                                    />

                                    <div className="calc-parameter-range">
                                        <span>{formatNumber(parameter.min)}</span>
                                        <span>{formatNumber(parameter.max)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="calc-keypad">
                    <div className="calc-key-cluster calc-keypad-left">
                        {activeTab === 'main' && renderMainKeys()}
                        {activeTab === 'abc' && renderAlphabetKeys()}
                        {activeTab === 'func' && renderFunctionKeys()}
                    </div>

                    <div className="calc-key-cluster calc-keypad-center">
                        <div className="calc-number-grid">
                            {NUMBER_KEYS.flat().map((key, index) => (
                                <button
                                    key={`${key.label}-${index}`}
                                    type="button"
                                    className={`calc-key ${key.type === 'number'
                                        ? 'number'
                                        : key.type === 'operator'
                                            ? 'operator'
                                            : 'ans'
                                        }`}
                                    onMouseDown={event => event.preventDefault()}
                                    onClick={() => handleKey(key)}
                                >
                                    {key.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="calc-key-cluster calc-keypad-right">
                        <div className="calc-right-grid">
                            <button
                                type="button"
                                className="calc-key operator"
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => insertText('%')}
                            >
                                %
                            </button>

                            <button
                                type="button"
                                className="calc-key function"
                                onMouseDown={event => event.preventDefault()}
                                onClick={handleTemplateKey}
                                title="Insert fraction"
                            >
                                <span className="calc-fraction-template">
                                    <span>a</span>
                                    <span>b</span>
                                </span>
                            </button>

                            <button
                                type="button"
                                className="calc-key nav"
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => moveCursor('left')}
                                title="Move cursor left"
                            >
                                ←
                            </button>

                            <button
                                type="button"
                                className="calc-key nav"
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => moveCursor('right')}
                                title="Move cursor right"
                            >
                                →
                            </button>

                            <button
                                type="button"
                                className="calc-key backspace"
                                onMouseDown={event => event.preventDefault()}
                                onClick={backspace}
                                title="Backspace"
                                aria-label="Backspace"
                            >
                                ⌫
                            </button>

                            <button
                                type="button"
                                className="calc-key enter"
                                onMouseDown={event => event.preventDefault()}
                                onClick={commitExpression}
                                title="Evaluate and add to history"
                                aria-label="Evaluate"
                            >
                                ↵
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
