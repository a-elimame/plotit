
import PlotterItem from './PlotterItem.jsx';

import './index.css';


function PlotterItemList({
  items = [],
  compiler,
  onItemChange,
  onItemRemove,
  onParameterChange,
}) {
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
          compiler={compiler}
          onChange={onItemChange}
          onRemove={onItemRemove}
          onParameterChange={onParameterChange}
        />
      ))}

    </div>
  );
}


export default PlotterItemList;
