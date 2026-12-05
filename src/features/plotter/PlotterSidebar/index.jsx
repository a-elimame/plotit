import {
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Redo2,
  Settings,
  Undo2,
} from 'lucide-react';

import { useEffect, useReducer, useRef, useState } from 'react';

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
      return commit(state, [...state.present, action.item]);

    case 'UPDATE': {
      const itemIndex = state.present.findIndex(
        item => item.id === action.id
      );

      if (itemIndex === -1) return state;

      if (state.present[itemIndex].value === action.value) {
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
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;

      const next = state.future[0];

      return {
        past: [...state.past, state.present],
        present: next,
        future: state.future.slice(1),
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

  const items = history.present;

  useEffect(() => {
    onItemsChange?.(items);
  }, [items, onItemsChange]);

  const addItem = () => {
    dispatch({
      type: 'ADD',
      item: createItem(nextId.current++),
    });
  };

  const removeItem = (id) => {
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
    setCollapsed(prev => !prev);
    setSettingsOpen(false);
  };

  return (
    <div className={collapsed ? 'plotter-sidebar collapsed' : 'plotter-sidebar'}>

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
            onClick={() => setSettingsOpen(prev => !prev)}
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

      {!collapsed && (
        <PlotterItemList
          items={items}
          compiler={compiler}
          onItemChange={updateItem}
          onItemRemove={removeItem}
        />
      )}

    </div>
  );
}

export default PlotterSidebar;
