
import {
  AudioWaveform,
  CheckCircle2,
  AlertCircle,
  Plus,
  Calculator,
  FunctionSquare,
} from 'lucide-react';

import MathExpressionView from './MathExpressionView.jsx';
import { getExpressionColor } from '../../../expressionColors.js';

import './ExpressionItem.css';

function formatNumber(value) {
  if (!Number.isFinite(value)) return String(value);

  return Number(value.toPrecision(7)).toString();
}

function formatResult(value) {
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }

  if (typeof value === 'number') {
    return formatNumber(value);
  }

  return String(value);
}

function ExpressionItem({
  id,
  value = '',
  handleUpdate,
  parseStatus = 'empty',
  parameter = null,
  onParameterChange,
  ast = null,
  parameters = [],
  onMathChange,

  undefinedParameter = null,
  errorMessage = '',
  onAddSlider,

  computedValue = null,
  isDerivative = false,
  derivativeVariable = null,
}) {
  const accent = getExpressionColor(id);

  const accentStyle = {
    '--expression-accent': accent,
  };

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

  // ==========================================
  // Mathfield input
  // ==========================================

  const handleMathChange = source => {
    if (onMathChange) {
      onMathChange(source);
      return;
    }

    handleUpdate?.({
      target: {
        value: source,
      },
    });
  };

  // ==========================================
  // Parameter slider
  // ==========================================

  const handleSliderChange = event => {
    onParameterChange?.(Number(event.target.value));
  };

  // ==========================================
  // Add undefined parameter
  // ==========================================

  const handleAddSlider = () => {
    if (!undefinedParameter || !onAddSlider) return;

    onAddSlider();
  };

  const hasComputedValue =
    computedValue !== null &&
    computedValue !== undefined;

  return (
    <>
      {/* Item header */}

      <div
        className="item-actions"
        style={accentStyle}
      >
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

      {/* Permanent mathematical editing surface */}

      <div
        className="item-content expression-item-content"
        style={accentStyle}
      >
        <div className="expression-editor">

          <div className="expression-editor-header">
            <span className="expression-editor-label">
              Expression
            </span>

            <span className={`expression-status ${parseStatus}`}>
              {status.label}
            </span>
          </div>

          <div className="expression-math-container">
            <MathExpressionView
              ast={ast}
              value={value}
              parameters={parameters}
              onChange={handleMathChange}
            />
          </div>

          {/* Scalar result */}

          {parseStatus === 'valid' &&
            !isDerivative &&
            hasComputedValue && (
              <div className="expression-result">
                <span className="expression-result-label">
                  <Calculator size={14} />
                  Result
                </span>

                <output className="expression-result-value">
                  {formatResult(computedValue)}
                </output>
              </div>
            )}

          {/* Derivative information */}

          {parseStatus === 'valid' && isDerivative && (
            <div className="expression-derivative-info">
              <FunctionSquare size={14} />

              <span>
                Derivative with respect to{' '}
                <span className="expression-derivative-variable">
                  {derivativeVariable ?? 'x'}
                </span>
                {' '}— function-valued expression
              </span>
            </div>
          )}

          {/* Compilation error */}

          {parseStatus === 'invalid' && errorMessage && (
            <div className="expression-error">
              <div className="expression-error-message">
                <AlertCircle size={14} />
                <span>{errorMessage}</span>
              </div>

              {undefinedParameter && (
                <button
                  type="button"
                  className="expression-add-parameter"
                  onClick={handleAddSlider}
                  disabled={!onAddSlider}
                >
                  <Plus size={13} />
                  Add <code>{undefinedParameter}</code> as slider
                </button>
              )}
            </div>
          )}

          {/* Assignment parameter slider */}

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
