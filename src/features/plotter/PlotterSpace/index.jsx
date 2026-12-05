import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Home, Minus, Plus } from 'lucide-react';

import Evaluator from '../../../engine/evaluator/Evaluator.ts';
import { getExpressionColor } from '../expressionColors.js';

import './index.css';

const INITIAL_VIEW = {
  xMin: -10,
  xMax: 10,
  yMin: -10,
  yMax: 10,
};

const MARGINS = {
  left: 54,
  right: 16,
  top: 16,
  bottom: 32,
};

const MIN_RANGE = 1e-8;
const MAX_RANGE = 1e8;

function getTickStep(range, targetTicks = 10) {
  const rawStep = range / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;

  return 10 * magnitude;
}

function getTickValues(min, max, step) {
  const values = [];
  const first = Math.ceil(min / step) * step;

  for (
    let value = first, count = 0;
    value <= max + step * 1e-8 && count < 200;
    value += step, count++
  ) {
    values.push(Number(value.toPrecision(12)));
  }

  return values;
}

function formatTick(value, step) {
  const decimals = Math.max(
    0,
    Math.min(8, -Math.floor(Math.log10(step)))
  );

  return Number(value.toFixed(decimals)).toString();
}

function drawGraph(canvas, width, height, series, view) {
  if (!canvas || width <= 0 || height <= 0) return;

  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);

  const context = canvas.getContext('2d');

  if (!context) return;

  context.setTransform(
    pixelRatio,
    0,
    0,
    pixelRatio,
    0,
    0
  );

  context.clearRect(0, 0, width, height);

  const styles = getComputedStyle(canvas);

  const gridColor =
    styles.getPropertyValue('--plotter-grid-color').trim() ||
    'rgba(128, 128, 128, 0.18)';

  const axisColor =
    styles.getPropertyValue('--plotter-axis-color').trim() ||
    'rgba(128, 128, 128, 0.75)';

  const textColor =
    styles.getPropertyValue('--text-secondary').trim() ||
    '#888888';

  const plot = {
    left: MARGINS.left,
    top: MARGINS.top,
    right: width - MARGINS.right,
    bottom: height - MARGINS.bottom,
  };

  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;

  if (plotWidth <= 0 || plotHeight <= 0) return;

  const xRange = view.xMax - view.xMin;
  const yRange = view.yMax - view.yMin;

  const xToPixel = x =>
    plot.left + ((x - view.xMin) / xRange) * plotWidth;

  const yToPixel = y =>
    plot.bottom - ((y - view.yMin) / yRange) * plotHeight;

  const xStep = getTickStep(xRange);
  const yStep = getTickStep(yRange);

  const xTicks = getTickValues(view.xMin, view.xMax, xStep);
  const yTicks = getTickValues(view.yMin, view.yMax, yStep);

  context.font = '11px sans-serif';
  context.lineWidth = 1;
  context.strokeStyle = gridColor;
  context.fillStyle = textColor;

  // Vertical grid lines.
  context.beginPath();

  for (const x of xTicks) {
    const pixelX = xToPixel(x);

    context.moveTo(pixelX, plot.top);
    context.lineTo(pixelX, plot.bottom);
  }

  context.stroke();

  // Horizontal grid lines.
  context.beginPath();

  for (const y of yTicks) {
    const pixelY = yToPixel(y);

    context.moveTo(plot.left, pixelY);
    context.lineTo(plot.right, pixelY);
  }

  context.stroke();

  // Coordinate axes.
  context.strokeStyle = axisColor;
  context.lineWidth = 1.4;
  context.beginPath();

  if (view.yMin <= 0 && view.yMax >= 0) {
    const axisY = yToPixel(0);

    context.moveTo(plot.left, axisY);
    context.lineTo(plot.right, axisY);
  }

  if (view.xMin <= 0 && view.xMax >= 0) {
    const axisX = xToPixel(0);

    context.moveTo(axisX, plot.top);
    context.lineTo(axisX, plot.bottom);
  }

  context.stroke();

  // Y-axis tick labels.
  context.textAlign = 'right';
  context.textBaseline = 'middle';

  for (const y of yTicks) {
    if (Math.abs(y) < 1e-10) continue;

    context.fillText(
      formatTick(y, yStep),
      plot.left - 9,
      yToPixel(y)
    );
  }

  // X-axis tick labels.
  context.textAlign = 'center';
  context.textBaseline = 'top';

  const xLabelY =
    view.yMin <= 0 && view.yMax >= 0
      ? Math.min(plot.bottom - 15, yToPixel(0) + 7)
      : plot.bottom + 7;

  for (const x of xTicks) {
    if (Math.abs(x) < 1e-10) continue;

    context.fillText(
      formatTick(x, xStep),
      xToPixel(x),
      xLabelY
    );
  }

  // Clip curves to the graph's plotting area.
  context.save();

  context.beginPath();
  context.rect(
    plot.left,
    plot.top,
    plotWidth,
    plotHeight
  );
  context.clip();

  for (const currentSeries of series) {
    context.beginPath();
    context.strokeStyle = currentSeries.color;
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    let penDown = false;
    let previousPoint = null;

    for (const point of currentSeries.points) {
      if (!point || !Number.isFinite(point.y)) {
        penDown = false;
        previousPoint = null;
        continue;
      }

      // Avoid connecting points across discontinuities or asymptotes.
      if (
        previousPoint &&
        Math.abs(point.y - previousPoint.y) > yRange * 2.5
      ) {
        penDown = false;
      }

      const pixelX = xToPixel(point.x);
      const pixelY = yToPixel(point.y);

      if (!penDown) {
        context.moveTo(pixelX, pixelY);
      } else {
        context.lineTo(pixelX, pixelY);
      }

      penDown = true;
      previousPoint = point;
    }

    context.stroke();
  }

  context.restore();
}

function zoomView(view, factor, anchorX, anchorY) {
  const currentXRange = view.xMax - view.xMin;
  const currentYRange = view.yMax - view.yMin;

  const nextXRange = Math.min(
    MAX_RANGE,
    Math.max(MIN_RANGE, currentXRange * factor)
  );

  const nextYRange = Math.min(
    MAX_RANGE,
    Math.max(MIN_RANGE, currentYRange * factor)
  );

  const xFraction =
    (anchorX - view.xMin) / currentXRange;

  const yFraction =
    (anchorY - view.yMin) / currentYRange;

  const xMin = anchorX - xFraction * nextXRange;
  const yMin = anchorY - yFraction * nextYRange;

  return {
    xMin,
    xMax: xMin + nextXRange,
    yMin,
    yMax: yMin + nextYRange,
  };
}

function PlotterSpace({
  compiler,
  items = [],
  symbolVersion = 0,
  parameterVersion = 0,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const viewRef = useRef(INITIAL_VIEW);

  const [view, setView] = useState(INITIAL_VIEW);
  const [size, setSize] = useState({
    width: 0,
    height: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const evaluator = useMemo(
    () => new Evaluator(compiler.getWorkspace()),
    [compiler]
  );

  const updateView = useCallback((nextView) => {
    viewRef.current = nextView;
    setView(nextView);
  }, []);

  const resetView = useCallback(() => {
    updateView({ ...INITIAL_VIEW });
  }, [updateView]);

  const zoomAtCenter = useCallback((factor) => {
    const current = viewRef.current;

    const centerX = (current.xMin + current.xMax) / 2;
    const centerY = (current.yMin + current.yMax) / 2;

    updateView(
      zoomView(current, factor, centerX, centerY)
    );
  }, [updateView]);

  // Compile expressions and extract graphable AST expressions.
  const expressions = useMemo(() => {
    if (!compiler) return [];

    return items.flatMap(item => {
      const source = item.value?.trim();

      if (!source) return [];

      try {
        const compilation = compiler.compile(source);

        if (!compilation?.success || !compilation.ast) {
          return [];
        }

        const statement = compilation.ast.body?.[0];

        if (statement?.kind === 'ExpressionStatement') {
          return [{
            id: item.id,
            color: getExpressionColor(item.id),
            expression: statement.expression,
            variable: 'x',
          }];
        }

        // A one-parameter function definition is also graphable.
        // For f(t) := sin(t), the plotted expression is sin(t).
        if (
          statement?.kind === 'FunctionDefinition' &&
          statement.parameters?.length === 1
        ) {
          return [{
            id: item.id,
            color: getExpressionColor(item.id),
            expression: statement.body,
            variable: statement.parameters[0],
          }];
        }

        return [];

      } catch {
        return [];
      }
    });
    // symbolVersion triggers recompilation when workspace symbols change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, compiler, symbolVersion]);

  // Numerically sample every expression over the visible X range.
  const sampledSeries = useMemo(() => {
    if (!size.width) return [];

    const sampleCount = Math.max(
      400,
      Math.min(1800, Math.round(size.width * 1.5))
    );

    return expressions.map(({ id, color, expression, variable }) => {
      const points = [];

      for (let i = 0; i <= sampleCount; i++) {
        const x =
          view.xMin +
          (i / sampleCount) * (view.xMax - view.xMin);

        try {
          const y = evaluator.evaluateAt(
            expression,
            variable,
            x
          );

          points.push(
            Number.isFinite(y)
              ? { x, y }
              : null
          );
        } catch {
          points.push(null);
        }
      }

      return {
        id,
        color,
        points,
      };
    });
    // parameterVersion ensures graph curves update when parameter sliders move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    expressions,
    evaluator,
    size.width,
    view.xMin,
    view.xMax,
    parameterVersion,
  ]);

  // Observe the graph container's actual size.
  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const updateSize = () => {
      const rectangle = container.getBoundingClientRect();

      setSize({
        width: rectangle.width,
        height: rectangle.height,
      });
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);

      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);

    return () => {
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Redraw the graph when its viewport, dimensions, or functions change.
  useEffect(() => {
    drawGraph(
      canvasRef.current,
      size.width,
      size.height,
      sampledSeries,
      view
    );
  }, [size, sampledSeries, view]);

  // Wheel zoom, anchored at the cursor position.
  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const handleWheel = (event) => {
      event.preventDefault();

      const rectangle = container.getBoundingClientRect();

      const plotWidth =
        rectangle.width - MARGINS.left - MARGINS.right;

      const plotHeight =
        rectangle.height - MARGINS.top - MARGINS.bottom;

      if (plotWidth <= 0 || plotHeight <= 0) return;

      const pixelX = event.clientX - rectangle.left;
      const pixelY = event.clientY - rectangle.top;

      const current = viewRef.current;

      // Cursor position expressed in graph coordinates.
      const xFraction = Math.min(
        1,
        Math.max(0, (pixelX - MARGINS.left) / plotWidth)
      );

      const yFraction = Math.min(
        1,
        Math.max(0, (rectangle.height - MARGINS.bottom - pixelY) / plotHeight)
      );

      const anchorX =
        current.xMin +
        xFraction * (current.xMax - current.xMin);

      const anchorY =
        current.yMin +
        yFraction * (current.yMax - current.yMin);

      const factor = Math.exp(event.deltaY * 0.001);

      updateView(
        zoomView(current, factor, anchorX, anchorY)
      );
    };

    container.addEventListener(
      'wheel',
      handleWheel,
      { passive: false }
    );

    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [updateView]);

  // Start panning.
  const handlePointerDown = (event) => {
    if (event.button !== 0) return;

    const container = containerRef.current;

    if (!container) return;

    container.setPointerCapture(event.pointerId);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startView: viewRef.current,
    };

    setIsDragging(true);
  };

  // Move the coordinate plane with the pointer.
  const handlePointerMove = (event) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    const container = containerRef.current;

    if (!container) return;

    const rectangle = container.getBoundingClientRect();

    const plotWidth =
      rectangle.width - MARGINS.left - MARGINS.right;

    const plotHeight =
      rectangle.height - MARGINS.top - MARGINS.bottom;

    if (plotWidth <= 0 || plotHeight <= 0) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;

    const start = drag.startView;

    const xShift =
      -(deltaX / plotWidth) * (start.xMax - start.xMin);

    const yShift =
      (deltaY / plotHeight) * (start.yMax - start.yMin);

    updateView({
      xMin: start.xMin + xShift,
      xMax: start.xMax + xShift,
      yMin: start.yMin + yShift,
      yMax: start.yMax + yShift,
    });
  };

  const handlePointerUp = (event) => {
    if (
      dragRef.current &&
      dragRef.current.pointerId === event.pointerId
    ) {
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  return (
    <div
      className={`plotter-space${isDragging ? ' is-dragging' : ''}`}
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={resetView}
    >
      <canvas
        ref={canvasRef}
        className="plotter-space-canvas"
        aria-label="Function graph"
      />

      {sampledSeries.length === 0 && (
        <div className="plotter-space-empty">
          {items.length === 0
            ? 'Your graph will appear here.'
            : 'Enter a valid expression or one-variable function to plot.'}
        </div>
      )}

      <div
        className="plotter-space-controls"
        onPointerDown={event => event.stopPropagation()}
        onDoubleClick={event => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomAtCenter(0.8)}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus />
        </button>

        <button
          type="button"
          onClick={() => zoomAtCenter(1.25)}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus />
        </button>

        <button
          type="button"
          onClick={resetView}
          title="Reset view"
          aria-label="Reset view"
        >
          <Home />
        </button>
      </div>

      <div className="plotter-space-hint">
        Scroll to zoom · Drag to navigate · Double-click to reset
      </div>
    </div>
  );
}

export default PlotterSpace;
