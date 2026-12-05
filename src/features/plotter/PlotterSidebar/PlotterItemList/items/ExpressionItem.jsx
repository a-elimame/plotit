
import { useLayoutEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import katex from 'katex';
import 'katex/dist/katex.min.css';

const EXPRESSION_COLORS = [
  '#579BFF',
  '#E36C78',
  '#42B994',
  '#AD82E8',
  '#D99B38',
  '#35B8B0',
];

const BUILTIN_FUNCTIONS = {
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
  abs: '\\operatorname{abs}',
  exp: '\\exp',
  ln: '\\ln',
  log: '\\log',
  log10: '\\log_{10}',
  floor: '\\lfloor',
  ceil: '\\lceil',
  round: '\\operatorname{round}',
  min: '\\min',
  max: '\\max',
  pow: '\\operatorname{pow}',
};

const CONSTANTS = {
  pi: '\\pi',
  tau: '\\tau',
  e: 'e',
};

const TOKEN_PATTERN =
  /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|:=|!=|<=|>=|\s+|./g;

function tokenize(source) {
  return (source.match(TOKEN_PATTERN) ?? []).filter(
    token => !/^\s+$/.test(token)
  );
}

function findClosingParenthesis(tokens, start, end) {
  let depth = 0;

  for (let i = start; i < end; i++) {
    if (tokens[i] === '(') depth++;
    if (tokens[i] === ')') depth--;

    if (depth === 0) return i;
  }

  return -1;
}

function identifierToTex(identifier) {
  if (CONSTANTS[identifier]) return CONSTANTS[identifier];

  return `\\mathit{${identifier}}`;
}

function tokenToTex(token) {
  if (/^(?:\d|\.)/.test(token)) {
    return token;
  }

  if (/^[a-zA-Z_]/.test(token)) {
    return BUILTIN_FUNCTIONS[token] ??
      identifierToTex(token);
  }

  const operators = {
    '*': '\\cdot',
    '/': '\\div',
    '%': '\\bmod',
    '!=': '\\ne',
    '<=': '\\le',
    '>=': '\\ge',
    ':=': '\\mathrel{:=}',
    '+': '+',
    '-': '-',
    '=': '=',
    '!': '!',
    ',': ',\\,',
    '(': '\\left(',
    ')': '\\right)',
    '[': '\\left[',
    ']': '\\right]',
  };

  return operators[token] ?? `\\text{${token}}`;
}

function tokensToTex(tokens, start = 0, end = tokens.length) {
  let result = '';

  for (let i = start; i < end; i++) {
    const token = tokens[i];

    if (
      token === 'sqrt' &&
      tokens[i + 1] === '('
    ) {
      const closing = findClosingParenthesis(
        tokens,
        i + 1,
        end
      );

      if (closing !== -1) {
        result += `\\sqrt{${tokensToTex(
          tokens,
          i + 2,
          closing
        )}}`;

        i = closing;
        continue;
      }
    }

    if (token === '^' && i + 1 < end) {
      if (tokens[i + 1] === '(') {
        const closing = findClosingParenthesis(
          tokens,
          i + 1,
          end
        );

        if (closing !== -1) {
          result += `^{${tokensToTex(
            tokens,
            i + 2,
            closing
          )}}`;

          i = closing;
          continue;
        }
      }

      result += `^{${tokenToTex(tokens[i + 1])}}`;
      i++;
      continue;
    }

    result += tokenToTex(token);
  }

  return result;
}

function sourceToTex(source) {
  return tokensToTex(tokenize(source));
}

function renderHighlighted(element, source, accent) {
  const tokens = source.match(TOKEN_PATTERN) ?? [];
  const fragment = document.createDocumentFragment();

  tokens.forEach(token => {
    const span = document.createElement('span');

    span.style.color = accent;
    span.textContent = token;

    fragment.appendChild(span);
  });

  element.replaceChildren(fragment);
}

function renderMath(element, source, accent) {
  if (!source.trim()) {
    element.replaceChildren();
    return;
  }

  katex.render(
    sourceToTex(source),
    element,
    {
      displayMode: false,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    }
  );

  element.querySelectorAll('.katex').forEach(node => {
    node.style.setProperty('color', accent, 'important');
  });
}

function getSelectionOffsets(element) {
  const selection = window.getSelection();

  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);

  if (
    !element.contains(range.startContainer) ||
    !element.contains(range.endContainer)
  ) {
    return null;
  }

  const getOffset = (node, offset) => {
    const range = document.createRange();

    range.selectNodeContents(element);
    range.setEnd(node, offset);

    return range.toString().length;
  };

  return {
    start: getOffset(range.startContainer, range.startOffset),
    end: getOffset(range.endContainer, range.endOffset),
  };
}

function setSelectionOffsets(element, start, end = start) {
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT
  );

  const nodes = [];
  let node;

  while ((node = walker.nextNode())) {
    nodes.push(node);
  }

  const locate = (offset) => {
    let remaining = offset;

    for (const textNode of nodes) {
      const length = textNode.textContent.length;

      if (remaining <= length) {
        return {
          node: textNode,
          offset: remaining,
        };
      }

      remaining -= length;
    }

    return {
      node: element,
      offset: element.childNodes.length,
    };
  };

  const startPosition = locate(start);
  const endPosition = locate(end);

  const range = document.createRange();

  range.setStart(startPosition.node, startPosition.offset);
  range.setEnd(endPosition.node, endPosition.offset);

  const selection = window.getSelection();

  selection.removeAllRanges();
  selection.addRange(range);
}

function formatNumber(value) {
  return Number(value.toPrecision(7)).toString();
}

function ExpressionItem({
  id,
  value = '',
  handleUpdate,
  parseStatus = 'empty',
  parameter = null,
  onParameterChange,
}) {
  const editorRef = useRef(null);
  const latestValue = useRef(value);

  const [editing, setEditing] = useState(false);

  const accent = EXPRESSION_COLORS[
    (Math.max(1, Number(id) || 1) - 1) %
    EXPRESSION_COLORS.length
  ];

  const statusConfig = {
    empty: {
      label: 'Ready',
      icon: AudioWaveform,
    },
    valid: {
      label: 'Valid',
      icon: CheckCircle2,
    },
    invalid: {
      label: 'Invalid',
      icon: AlertCircle,
    },
  };

  const status = statusConfig[parseStatus] ?? statusConfig.empty;
  const StatusIcon = status.icon;

  useLayoutEffect(() => {
    latestValue.current = value;

    const editor = editorRef.current;
    if (!editor) return;

    if (editing) {
      if (editor.textContent !== value) {
        const selection = getSelectionOffsets(editor);

        renderHighlighted(editor, value, accent);

        if (selection) {
          setSelectionOffsets(
            editor,
            Math.min(selection.start, value.length),
            Math.min(selection.end, value.length)
          );
        }
      }
    } else {
      renderMath(editor, value, accent);
    }
  }, [value, editing, accent]);

  const handleFocus = () => {
    const editor = editorRef.current;
    if (!editor) return;

    setEditing(true);
    renderHighlighted(editor, latestValue.current, accent);

    requestAnimationFrame(() => {
      if (document.activeElement !== editor) return;

      setSelectionOffsets(editor, latestValue.current.length);
    });
  };

  const handleBlur = () => {
    setEditing(false);

    if (editorRef.current) {
      renderMath(editorRef.current, latestValue.current, accent);
    }
  };

  const handleInput = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const selection = getSelectionOffsets(editor);
    const source = editor.textContent ?? '';

    latestValue.current = source;

    renderHighlighted(editor, source, accent);

    if (selection) {
      setSelectionOffsets(
        editor,
        selection.start,
        selection.end
      );
    }

    handleUpdate({
      target: {
        value: source,
      },
    });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
    }

    if (
      (event.ctrlKey || event.metaKey) &&
      ['b', 'i', 'u'].includes(event.key.toLowerCase())
    ) {
      event.preventDefault();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();

    const editor = editorRef.current;
    if (!editor) return;

    const pastedText = event.clipboardData
      .getData('text/plain')
      .replace(/[\r\n]+/g, ' ');

    const selection = getSelectionOffsets(editor);
    const source = editor.textContent ?? '';

    const start = selection?.start ?? source.length;
    const end = selection?.end ?? start;

    const nextValue =
      source.slice(0, start) +
      pastedText +
      source.slice(end);

    latestValue.current = nextValue;

    renderHighlighted(editor, nextValue, accent);

    setSelectionOffsets(
      editor,
      start + pastedText.length
    );

    handleUpdate({
      target: {
        value: nextValue,
      },
    });
  };

  const handleSliderChange = (event) => {
    onParameterChange?.(Number(event.target.value));
  };

  return (
    <>
      <style>{`
        .expression-item-content {
          display: block;
          flex: 1;
          min-width: 0;
          height: auto;
          padding: 10px 14px;
        }

        .expression-editor {
          display: flex;
          flex-direction: column;
          gap: 6px;
          width: 100%;
          min-width: 0;
        }

        .expression-editor-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 18px;
        }

        .expression-editor-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--text-secondary, #929292);
          font-size: 11px;
          font-weight: 500;
        }

        .expression-editor-label::before {
          content: '';
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: ${accent};
        }

        .expression-status {
          font-size: 10px;
          font-weight: 450;
        }

        .expression-status.empty {
          color: var(--text-secondary, #888);
        }

        .expression-status.valid {
          color: #65C99A;
        }

        .expression-status.invalid {
          color: #EC8585;
        }

        .expression-input-shell {
          width: 100%;
          min-width: 0;
          min-height: 44px;
          display: flex;
          align-items: center;
          padding: 8px 10px;
          overflow-x: auto;
          border: 1px solid transparent;
          border-radius: 6px;
          background: transparent;
          transition: background 140ms ease, border-color 140ms ease;
        }

        .expression-input-shell:focus-within {
          background: ${accent}0B;
          border-color: ${accent}55;
          box-shadow: none;
        }

        .expression-editable {
          width: 100%;
          min-width: max-content;
          min-height: 25px;
          outline: none;
          white-space: pre;
          color: ${accent} !important;
          caret-color: ${accent};
        }

        .expression-editable.is-editing {
          font-family: 'KaTeX_Main', 'Cambria Math', serif;
          font-size: 19px;
          font-weight: 400;
          line-height: 1.5;
        }

        .expression-editable.is-rendered {
          display: flex;
          align-items: center;
          font-size: 19px;
          line-height: 1.5;
          cursor: text;
        }

        .expression-editable:empty::before {
          content: attr(data-placeholder);
          color: var(--text-secondary, #999);
          opacity: 0.65;
          font-size: 15px;
          pointer-events: none;
        }

        .expression-action-button {
          width: 27px !important;
          height: 27px !important;
          min-width: 27px !important;
          padding: 0 !important;
          display: grid !important;
          place-items: center !important;
          border: 1px solid ${accent} !important;
          border-radius: 50% !important;
          background: ${accent} !important;
          color: #ffffff !important;
          opacity: 1 !important;
          box-shadow: none !important;
          cursor: default;
        }

        .expression-action-button svg {
          width: 14px;
          height: 14px;
          color: #ffffff !important;
          stroke: #ffffff !important;
          opacity: 1 !important;
        }

        .expression-editable.is-rendered .katex {
          color: ${accent} !important;
          font-size: 1.08em;
        }

        .expression-editable.is-rendered .katex-display {
          margin: 0;
        }

        .expression-parameter {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 8px 10px 5px;
          margin-top: 2px;
          border-top: 1px solid rgba(128, 128, 128, 0.13);
        }

        .expression-parameter-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: var(--text-secondary, #929292);
          font-size: 11px;
        }

        .expression-parameter-name {
          color: ${accent};
          font-family: 'JetBrains Mono', monospace;
          font-weight: 600;
        }

        .expression-parameter-value {
          color: var(--text-primary, #e5e5e5);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }

        .expression-parameter input[type="range"] {
          width: 100%;
          height: 4px;
          margin: 4px 0;
          accent-color: ${accent};
          cursor: pointer;
        }

        .expression-parameter-range {
          display: flex;
          justify-content: space-between;
          color: var(--text-secondary, #888);
          font-family: 'JetBrains Mono', monospace;
          font-size: 9px;
          font-variant-numeric: tabular-nums;
        }

        @media (max-width: 520px) {
          .expression-item-content {
            padding: 9px 10px;
          }

          .expression-editable.is-editing,
          .expression-editable.is-rendered {
            font-size: 17px;
          }
        }
      `}</style>

      <div className="item-actions">
        <div className="item-actions-drag" />

        <span
          className="item-number"
          style={{
            color: accent,
            backgroundColor: `${accent}20`,
            border: `1px solid ${accent}55`,
            borderRadius: '5px',
          }}
        >
          {id}
        </span>

        <div className="item-action">
          <button
            type="button"
            className="expression-action-button"
            title={status.label}
            aria-label={status.label}
            tabIndex={-1}
          >
            <StatusIcon size={14} />
          </button>
        </div>
      </div>

      <div className="item-content expression-item-content">
        <div className="expression-editor">
          <div className="expression-editor-header">
            <span className="expression-editor-label">
              Expression
            </span>

            <span className={`expression-status ${parseStatus}`}>
              {status.label}
            </span>
          </div>

          <div className="expression-input-shell">
            <div
              ref={editorRef}
              id={`expression-input-${id}`}
              className={`item-custom-input expression-editable ${editing ? 'is-editing' : 'is-rendered'
                }`}
              contentEditable={editing}
              suppressContentEditableWarning
              role="textbox"
              tabIndex={0}
              aria-label={`Expression ${id}`}
              aria-multiline="false"
              spellCheck={false}
              data-placeholder="Enter an expression..."
              onFocus={handleFocus}
              onBlur={handleBlur}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
            />
          </div>

          {parameter && (
            <div className="expression-parameter">
              <div className="expression-parameter-heading">
                <span>
                  <span className="expression-parameter-name">
                    {parameter.name}
                  </span>
                  {' '}parameter
                </span>

                <output className="expression-parameter-value">
                  {formatNumber(parameter.value)}
                </output>
              </div>

              <input
                type="range"
                min={parameter.min}
                max={parameter.max}
                step={parameter.step}
                value={parameter.value}
                onChange={handleSliderChange}
                aria-label={`Adjust parameter ${parameter.name}`}
              />

              <div className="expression-parameter-range">
                <span>{formatNumber(parameter.min)}</span>
                <span>{formatNumber(parameter.max)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default ExpressionItem;
