import { useEffect, useLayoutEffect, useRef } from 'react';
import 'mathlive';

import {
  asciiMathToPlotit,
  expressionToLatex,
  latexToPlotit,
  sourceToLatex,
} from './mathConversion.js';

import './MathExpressionView.css';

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

  useEffect(() => {
    onChangeRef.current = onChange;
    currentValueRef.current = value;
  }, [onChange, value]);

  // ==========================================
  // Register MathLive events
  // ==========================================

  useEffect(() => {
    const field = fieldRef.current;

    if (!field) return;

    field.smartMode = false;
    field.smartFence = true;
    field.smartSuperscript = true;
    field.letterShapeStyle = 'tex';
    field.mathVirtualKeyboardPolicy = 'manual';

    const handleInput = () => {
      let latex;
      let ascii;

      try {
        latex = field.getValue('latex');
        ascii = field.getValue('ascii-math');
      } catch (error) {
        console.error(
          'Could not read the MathLive expression:',
          error
        );

        return;
      }

      const source = latex && latex.trim()
        ? latexToPlotit(latex)
        : asciiMathToPlotit(ascii);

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

    if (!initializedRef.current) {
      field.setValue(nextLatex, {
        silenceNotifications: true,
      });

      initializedRef.current = true;
      previousValueRef.current = value;

      return;
    }

    if (emittedValueRef.current === value) {
      emittedValueRef.current = null;
      previousValueRef.current = value;
      return;
    }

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
      <math-field
        ref={fieldRef}
        class="plotit-mathfield"
        aria-label="Editable mathematical expression"
        math-virtual-keyboard-policy="manual"
        smart-fence
        smart-superscript
      />
    </div>
  );
}
