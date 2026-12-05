
import {
  AudioWaveform,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import MathExpressionView from './MathExpressionView.jsx';


const EXPRESSION_COLORS = [
  '#579BFF',
  '#E36C78',
  '#42B994',
  '#AD82E8',
  '#D99B38',
  '#35B8B0',
];

export function getExpressionColor(id) {
  return EXPRESSION_COLORS[
    (Math.max(1, Number(id) || 1) - 1) %
    EXPRESSION_COLORS.length
  ];
}


function formatNumber(value) {
  if (!Number.isFinite(value)) return String(value);

  return Number(value.toPrecision(7)).toString();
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
}) {
  const accent = getExpressionColor(id);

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
      label: 'Incomplete',
      icon: AlertCircle,
    },
  };

  const status = statusConfig[parseStatus] ?? statusConfig.empty;
  const StatusIcon = status.icon;


  // ==========================================
  // Mathfield input
  // ==========================================

  const handleMathChange = (source) => {
    if (onMathChange) {
      onMathChange(source);
      return;
    }

    // Compatibility with the existing item callback.
    handleUpdate?.({
      target: {
        value: source,
      },
    });
  };


  // ==========================================
  // Parameter slider
  // ==========================================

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
          display: inline-flex;
          align-items: center;
          gap: 5px;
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

        .expression-math-container {
          display: flex;
          align-items: center;
          width: 100%;
          min-width: 0;
          min-height: 48px;
          overflow-x: auto;
          border: 1px solid transparent;
          border-radius: 7px;
          background: transparent;
          transition:
            background 140ms ease,
            border-color 140ms ease;
        }

        .expression-math-container:focus-within {
          background: ${accent}09;
          border-color: ${accent}55;
        }

        .expression-math-container .math-expression-view {
          width: 100%;
          min-width: 0;
          color: ${accent};
        }

        .expression-math-container math-field {
          width: 100%;
          min-height: 45px;
          color: ${accent};
          font-size: 21px;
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
          box-shadow: none !important;
          cursor: default;
        }

        .expression-action-button svg {
          width: 14px;
          height: 14px;
          color: #ffffff !important;
          stroke: #ffffff !important;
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

          .expression-math-container math-field {
            font-size: 18px;
          }
        }
      `}</style>


      {/* Item header */}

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


      {/* One permanent mathematical editing surface */}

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

          <div className="expression-math-container">

            <MathExpressionView
              ast={ast}
              value={value}
              parameters={parameters}
              onChange={handleMathChange}
            />

          </div>


          {/* Parameter slider */}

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
