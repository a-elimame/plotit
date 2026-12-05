
import {
  AudioWaveform,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

function ExpressionItem({
  id,
  value = '',
  handleUpdate,
  parseStatus = 'empty',
}) {

  const statusConfig = {
    empty: {
      icon: <AudioWaveform />,
      title: 'Enter an expression',
      color: 'inherit',
    },

    valid: {
      icon: <CheckCircle2 />,
      title: 'Valid expression',
      color: '#4ade80',
    },

    invalid: {
      icon: <AlertCircle />,
      title: 'Invalid mathematical syntax',
      color: '#f87171',
    },
  };

  const status = statusConfig[parseStatus] ?? statusConfig.empty;

  return (
    <>
      <div className="item-actions">

        <div className="item-actions-drag"></div>

        <span className="item-number">
          {id}
        </span>

        <div className="item-action">
          <button
            type="button"
            title={status.title}
            aria-label={status.title}
            style={{ color: status.color }}
          >
            {status.icon}
          </button>
        </div>

      </div>

      <div className="item-content">

        <input
          className="item-custom-input"
          value={value}
          onChange={handleUpdate}
          spellCheck={false}
          placeholder="Enter an expression..."
        />

      </div>
    </>
  );
}

export default ExpressionItem;
