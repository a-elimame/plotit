
import PlotterItem from './PlotterItem.jsx';
import parse from '../../../../engine/parser/Parser.ts';

import './index.css';

function PlotterItemList({ items, onItemChange, onItemRemove }) {

  return (
    <div className="plotter-item-list">

      {items.length === 0 && (
        <div className="plotter-item-list-empty">
          No items yet. Press + to add an expression.
        </div>
      )}

      {items.map(item => (
        <PlotterItem
          key={item.id}
          item={item}
          parse={parse}
          onChange={onItemChange}
          onRemove={onItemRemove}
        />
      ))}

    </div>
  );
}

export default PlotterItemList;
