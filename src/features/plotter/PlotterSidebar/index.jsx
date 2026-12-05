import {
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Redo2,
  Settings,
  Undo2,
} from 'lucide-react';

import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import PlotterItemList from './PlotterItemList';
import {
  canRegisterSliderName,
  getSliderRange,
  syncWorkspace,
} from '../workspaceSync.js';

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
  revision: 1,
};

function commit(state, nextPresent) {
  if (nextPresent === state.present) return state;

  return {
    past: [...state.past, state.present],
    present: nextPresent,
    future: [],
    revision: state.revision + 1,
  };
}

function historyReducer(state, action) {
  switch (action.type) {
    case 'ADD':
      return commit(state, [...state.present, action.item]);

    case 'UPDATE': {
      const index = state.present.findIndex(
        item => item.id === action.id
      );

      if (index === -1) return state;

      if (state.present[index].value === action.value) {
        return state;
      }

      const nextPresent = state.present.map(item =>
        item.id === action.id
          ? { ...item, value: action.value }
          : item
      );

      return commit(state, nextPresent);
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

      const previous = state.past[state.past.length - 1];

      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        revision: state.revision + 1,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;

      const next = state.future[0];

      return {
        past: [...state.past, state.present],
        present: next,
        future: state.future.slice(1),
        revision: state.revision + 1,
      };
    }

    default:
      return state;
  }
}

function PlotterSidebar({ compiler, onItemsChange }) {
  const [history, dispatch] = useReducer(
    historyReducer,
    initialState
  );

  const nextId = useRef(2);

  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [parameters, setParameters] = useState([]);
  const [sliderVersion, setSliderVersion] = useState(0);
  const [parameterVersion, setParameterVersion] = useState(0);

  const items = history.present;
  const syncVersion = history.revision + sliderVersion;

  // Synchronize workspace symbols and assignment declarations synchronously
  // before child PlotterItems compile against the workspace.
  const syncedState = useMemo(() => {
    syncWorkspace({
      compiler,
      items,
      manualSliders: parameters,
    });

    return {
      items,
      symbolVersion: syncVersion,
      parameterVersion,
    };
  }, [compiler, items, parameters, syncVersion, parameterVersion]);

  useEffect(() => {
    onItemsChange?.(syncedState.items, {
      symbolVersion: syncedState.symbolVersion,
      parameterVersion: syncedState.parameterVersion,
    });
  }, [syncedState, onItemsChange]);

  const notifyParameterChange = () => {
    setParameterVersion(previous => previous + 1);
  };

  // ==========================================
  // Parameter management
  // ==========================================

  const addSlider = rawName => {
    const name = String(rawName ?? '').trim();
    const workspace = compiler.getWorkspace();

    if (!canRegisterSliderName(name, workspace)) {
      return false;
    }

    const value = 1;
    const range = getSliderRange(value);

    workspace.parameterStore.register(name, {
      value,
      defaultValue: value,
      min: range.min,
      max: range.max,
      step: range.step,
    });

    workspace.symbolTable.set(name, {
      kind: 'parameter',
      defaultValue: value,
      mutable: true,
      builtin: false,
    });

    setParameters(previous => {
      if (previous.some(parameter => parameter.name === name)) {
        return previous;
      }

      return [
        ...previous,
        {
          name,
          value,
          ...range,
        },
      ];
    });

    setSliderVersion(previous => previous + 1);
    setParameterVersion(previous => previous + 1);

    return true;
  };

  const updateSlider = (name, nextValue) => {
    const workspace = compiler.getWorkspace();

    const updated = workspace.setParameterValue(
      name,
      nextValue
    );

    if (!updated) return;

    const currentParam = workspace.getParameter(name);
    const resolvedValue = currentParam ? currentParam.value : nextValue;

    setParameters(previous =>
      previous.map(parameter =>
        parameter.name === name
          ? { ...parameter, value: resolvedValue }
          : parameter
      )
    );

    setSliderVersion(previous => previous + 1);
    setParameterVersion(previous => previous + 1);
  };

  const removeSlider = name => {
    const workspace = compiler.getWorkspace();
    const symbol = workspace.getSymbol(name);

    if (!symbol || symbol.kind !== 'parameter') return;

    workspace.parameterStore.delete(name);
    workspace.symbolTable.delete(name);

    setParameters(previous =>
      previous.filter(parameter => parameter.name !== name)
    );

    setSliderVersion(previous => previous + 1);
    setParameterVersion(previous => previous + 1);
  };

  // ==========================================
  // Expression management
  // ==========================================

  const addItem = () => {
    dispatch({
      type: 'ADD',
      item: createItem(nextId.current++),
    });
  };

  const removeItem = id => {
    dispatch({ type: 'REMOVE', id });
  };

  const updateItem = (id, value) => {
    dispatch({ type: 'UPDATE', id, value });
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

  // ==========================================
  // Render
  // ==========================================

  return (
    <div
      className={
        collapsed
          ? 'plotter-sidebar collapsed'
          : 'plotter-sidebar'
      }
    >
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

      {settingsOpen && !collapsed && (
        <div className="sidebar-settings">
          <h4>Plotter settings</h4>

          <p>
            {items.length} {items.length === 1 ? 'item' : 'items'}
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

      {!collapsed && parameters.length > 0 && (
        <div className="sidebar-parameters">
          <h4>Parameters</h4>

          {parameters.map(parameter => {
            const liveParam = compiler.getWorkspace().getParameter(parameter.name) ?? parameter;
            return (
              <div
                key={parameter.name}
                className="sidebar-parameter"
              >
                <div className="sidebar-parameter-heading">
                  <span className="sidebar-parameter-name">
                    {parameter.name}
                  </span>

                  <div className="sidebar-parameter-controls">
                    <output className="sidebar-parameter-value">
                      {Number(liveParam.value.toPrecision(7))}
                    </output>

                    <button
                      type="button"
                      onClick={() => removeSlider(parameter.name)}
                      title={`Remove parameter ${parameter.name}`}
                      aria-label={`Remove parameter ${parameter.name}`}
                    >
                      ×
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min={liveParam.min}
                  max={liveParam.max}
                  step={liveParam.step}
                  value={liveParam.value}
                  onChange={event =>
                    updateSlider(
                      parameter.name,
                      Number(event.target.value)
                    )
                  }
                  aria-label={`Adjust parameter ${parameter.name}`}
                />

                <div className="sidebar-parameter-range">
                  <span>{liveParam.min}</span>
                  <span>{liveParam.max}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!collapsed && (
        <PlotterItemList
          items={items}
          compiler={compiler}
          symbolVersion={syncVersion}
          parameterVersion={parameterVersion}
          onItemChange={updateItem}
          onItemRemove={removeItem}
          onParameterChange={notifyParameterChange}
          onAddSlider={addSlider}
        />
      )}
    </div>
  );
}

export default PlotterSidebar;
