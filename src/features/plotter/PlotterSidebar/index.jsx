
import {
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Redo2,
  Settings,
  Undo2,
  X,
} from 'lucide-react';

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';

import PlotterItemList from './PlotterItemList';

import './index.css';

function createItem(id) {
  return {
    id,
    value: '',
  };
}

const initialState = {
  past: [],
  present: [createItem(1)],
  future: [],
};

function commit(state, nextPresent) {
  if (nextPresent === state.present) return state;

  return {
    past: [...state.past, state.present],
    present: nextPresent,
    future: [],
  };
}

function historyReducer(state, action) {
  switch (action.type) {
    case 'ADD':
      return commit(state, [
        ...state.present,
        action.item,
      ]);

    case 'UPDATE': {
      const existing = state.present.find(
        item => item.id === action.id
      );

      if (!existing || existing.value === action.value) {
        return state;
      }

      return commit(
        state,
        state.present.map(item =>
          item.id === action.id
            ? { ...item, value: action.value }
            : item
        )
      );
    }

    case 'REMOVE':
      return commit(
        state,
        state.present.filter(item => item.id !== action.id)
      );

    case 'CLEAR':
      return commit(state, []);

    case 'UNDO': {
      if (state.past.length === 0) return state;

      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;

      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
      };
    }

    default:
      return state;
  }
}

function formatValue(value) {
  return Number(value.toPrecision(7)).toString();
}

function getSliderRange(value) {
  const radius = Math.max(10, Math.abs(value) * 2);

  return {
    min: Math.min(-10, value - radius),
    max: Math.max(10, value + radius),
    step: 0.1,
  };
}

function PlotterSidebar({
  compiler,
  onItemsChange,
}) {
  const [history, dispatch] = useReducer(
    historyReducer,
    initialState
  );

  const nextId = useRef(2);

  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [parameters, setParameters] = useState([]);

  const items = history.present;

  const workspace = compiler.getWorkspace();

  /*
   * Synchronize expression items with PlotterSpace.
   */
  useEffect(() => {
    onItemsChange?.(items);
  }, [items, onItemsChange]);

  /*
   * Notify the parent that the shared mathematical workspace
   * has changed. A new item array triggers graph recompilation.
   */
  const notifyGraph = useCallback(() => {
    onItemsChange?.(
      history.present.map(item => ({ ...item }))
    );
  }, [history.present, onItemsChange]);

  /*
   * Add a global parameter.
   *
   * The parameter exists in both:
   * 1. ParameterStore: holds its current numerical value.
   * 2. SymbolTable: makes the identifier visible to semantic analysis.
   */
  const addSlider = useCallback((rawName) => {
    const name = rawName.trim();

    if (!/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(name)) {
      return false;
    }

    // Do not override existing variables, functions or builtins.
    if (workspace.hasSymbol(name)) {
      return false;
    }

    const initialValue = 1;
    const range = getSliderRange(initialValue);

    workspace.parameterStore.register(name, {
      value: initialValue,
      defaultValue: initialValue,
      min: range.min,
      max: range.max,
      step: range.step,
    });

    workspace.symbolTable.set(name, {
      kind: 'parameter',
      defaultValue: initialValue,
      mutable: true,
      builtin: false,
    });

    setParameters(current => [
      ...current,
      {
        name,
        value: initialValue,
        defaultValue: initialValue,
        min: range.min,
        max: range.max,
        step: range.step,
      },
    ]);

    notifyGraph();

    return true;
  }, [workspace, notifyGraph]);

  /*
   * Update a global parameter.
   *
   * Every expression using this identifier will now evaluate
   * with the same updated value.
   */
  const updateSlider = useCallback((name, nextValue) => {
    const existing = parameters.find(
      parameter => parameter.name === name
    );

    if (!existing || !Number.isFinite(nextValue)) {
      return;
    }

    workspace.setParameterValue(name, nextValue);

    setParameters(current =>
      current.map(parameter =>
        parameter.name === name
          ? { ...parameter, value: nextValue }
          : parameter
      )
    );

    notifyGraph();
  }, [parameters, workspace, notifyGraph]);

  /*
   * Remove a parameter from the shared workspace.
   */
  const removeSlider = useCallback((name) => {
    const existingSymbol = workspace.getSymbol(name);

    if (
      !existingSymbol ||
      existingSymbol.kind !== 'parameter' ||
      existingSymbol.builtin
    ) {
      return;
    }

    workspace.parameterStore.delete(name);
    workspace.removeSymbol(name);

    setParameters(current =>
      current.filter(parameter => parameter.name !== name)
    );

    notifyGraph();
  }, [workspace, notifyGraph]);

  /*
   * Item operations.
   */
  const addItem = () => {
    dispatch({
      type: 'ADD',
      item: createItem(nextId.current++),
    });
  };

  const updateItem = (id, value) => {
    dispatch({
      type: 'UPDATE',
      id,
      value,
    });
  };

  const removeItem = id => {
    dispatch({
      type: 'REMOVE',
      id,
    });
  };

  const undo = () => {
    dispatch({ type: 'UNDO' });
  };

  const redo = () => {
    dispatch({ type: 'REDO' });
  };

  const clearItems = () => {
    dispatch({ type: 'CLEAR' });
    setSettingsOpen(false);
  };

  const toggleCollapsed = () => {
    setCollapsed(previous => !previous);
    setSettingsOpen(false);
  };

  return (
    <>
      <style>{`
        .plotter-parameters {
          padding: 12px 14px;
          border-bottom: 1px solid var(
            --border-color,
            rgba(128, 128, 128, .15)
          );
        }

        .plotter-parameters-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
          color: var(--text-secondary, #929292);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: .04em;
          text-transform: uppercase;
        }

        .plotter-parameters-count {
          min-width: 19px;
          padding: 2px 6px;
          border-radius: 10px;
          background: rgba(128, 128, 128, .1);
          text-align: center;
          font-size: 10px;
        }

        .plotter-parameter-row {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 9px 0;
        }

        .plotter-parameter-info {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .plotter-parameter-name {
          color: var(--text-primary, #e5e5e5);
          font-family: 'JetBrains Mono', monospace;
          font-size: 13px;
          font-weight: 600;
        }

        .plotter-parameter-value {
          color: var(--text-primary, #e5e5e5);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }

        .plotter-parameter-remove {
          width: 23px;
          height: 23px;
          padding: 0;
          display: grid;
          place-items: center;
          border: none;
          border-radius: 5px;
          background: transparent;
          color: var(--text-secondary, #888);
          cursor: pointer;
        }

        .plotter-parameter-remove:hover {
          background: rgba(220, 80, 80, .12);
          color: #e47777;
        }

        .plotter-parameter-row input[type="range"] {
          width: 100%;
          height: 4px;
          margin: 4px 0;
          accent-color: var(--primary-color, #579BFF);
          cursor: pointer;
        }

        .plotter-parameter-range {
          display: flex;
          justify-content: space-between;
          color: var(--text-secondary, #888);
          font-family: 'JetBrains Mono', monospace;
          font-size: 9px;
          font-variant-numeric: tabular-nums;
        }

        .plotter-parameters-empty {
          padding: 9px 0;
          color: var(--text-secondary, #888);
          font-size: 11px;
          line-height: 1.6;
        }
      `}</style>

      <div
        className={
          collapsed
            ? 'plotter-sidebar collapsed'
            : 'plotter-sidebar'
        }
      >
        {/* Main sidebar toolbar */}
        <div className="sidebar-actions">

          <div className="sidebar-action">
            <button
              type="button"
              onClick={addItem}
              title="Add expression"
              aria-label="Add expression"
            >
              <Plus />
            </button>
          </div>

          <div className="sidebar-action sidebar-action-large">
            <button
              type="button"
              onClick={undo}
              disabled={history.past.length === 0}
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 />
            </button>

            <button
              type="button"
              onClick={redo}
              disabled={history.future.length === 0}
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 />
            </button>
          </div>

          <div className="sidebar-action sidebar-action-large">
            <button
              type="button"
              onClick={() => setSettingsOpen(previous => !previous)}
              title="Settings"
              aria-label="Settings"
              aria-expanded={settingsOpen}
            >
              <Settings />
            </button>

            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
            </button>
          </div>

        </div>

        {/* Sidebar settings */}
        {settingsOpen && !collapsed && (
          <div className="sidebar-settings">
            <h4>Plotter settings</h4>

            <p>
              {items.length}{' '}
              {items.length === 1 ? 'item' : 'items'}
            </p>

            <button
              type="button"
              onClick={clearItems}
              disabled={items.length === 0}
            >
              Clear all items
            </button>
          </div>
        )}

        {/* Global parameter panel */}
        {!collapsed && (
          <section className="plotter-parameters">

            <div className="plotter-parameters-header">
              <span>Parameters</span>

              <span className="plotter-parameters-count">
                {parameters.length}
              </span>
            </div>

            {parameters.length === 0 ? (
              <div className="plotter-parameters-empty">
                Undefined identifiers can be added here as sliders
                from an expression.
              </div>
            ) : (
              parameters.map(parameter => (
                <div
                  className="plotter-parameter-row"
                  key={parameter.name}
                >
                  <div className="plotter-parameter-info">
                    <span className="plotter-parameter-name">
                      {parameter.name}
                    </span>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                      }}
                    >
                      <output className="plotter-parameter-value">
                        {formatValue(parameter.value)}
                      </output>

                      <button
                        type="button"
                        className="plotter-parameter-remove"
                        title={`Remove slider ${parameter.name}`}
                        aria-label={`Remove slider ${parameter.name}`}
                        onClick={() => removeSlider(parameter.name)}
                      >
                        <X size={13} />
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
                      updateSlider(
                        parameter.name,
                        Number(event.target.value)
                      )
                    }
                    aria-label={`Adjust parameter ${parameter.name}`}
                  />

                  <div className="plotter-parameter-range">
                    <span>{formatValue(parameter.min)}</span>
                    <span>{formatValue(parameter.max)}</span>
                  </div>
                </div>
              ))
            )}

          </section>
        )}

        {/* Expression list */}
        {!collapsed && (
          <PlotterItemList
            items={items}
            compiler={compiler}
            onItemChange={updateItem}
            onItemRemove={removeItem}
            onAddSlider={addSlider}
          />
        )}

      </div>
    </>
  );
}

export default PlotterSidebar;
