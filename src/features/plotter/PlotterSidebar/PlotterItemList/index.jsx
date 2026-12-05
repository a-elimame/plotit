
import { useRef, useState } from 'react';

import PlotterItem from './PlotterItem.jsx';
import Lexer from '../../../../engine/lexer/Lexer.ts';
import parse from '../../../../engine/parser/Parser.ts';

function PlotterItemList() {

  const nextId = useRef(2);

  const [items, setItems] = useState(() => [
    {
      id: 1,
      lexer: new Lexer(),
    },
  ]);

  const addItem = () => {
    const id = nextId.current++;

    setItems(previousItems => [
      ...previousItems,
      {
        id,
        lexer: new Lexer(),
      },
    ]);
  };

  const removeItem = (id) => {
    setItems(previousItems =>
      previousItems.filter(item => item.id !== id)
    );
  };

  return (
    <div className="plotter-item-list">

      {items.map(item => (
        <div
          className="plotter-item-entry"
          key={item.id}
          data-item-id={item.id}
        >
          <PlotterItem
            id={item.id}
            type="expression"
            lexer={item.lexer}
            parse={parse}
          />

          <button
            type="button"
            onClick={() => removeItem(item.id)}
            aria-label={`Remove item ${item.id}`}
          >
            Remove
          </button>
        </div>
      ))}

      <button
        type="button"
        className="add-plotter-item"
        onClick={addItem}
      >
        + Add expression
      </button>

    </div>
  );
}

export default PlotterItemList;
