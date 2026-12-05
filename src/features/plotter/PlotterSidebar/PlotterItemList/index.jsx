import PlotterItem from './PlotterItem.jsx';

import './index.css';

function PlotterItemList({
  items = [],
  compiler,
  symbolVersion = 0,
  parameterVersion = 0,
  onItemChange,
  onItemRemove,
  onParameterChange,
  onAddSlider,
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
          symbolVersion={symbolVersion}
          parameterVersion={parameterVersion}
          onChange={onItemChange}
          onRemove={onItemRemove}
          onParameterChange={onParameterChange}
          onAddSlider={onAddSlider}
        />
      ))}
    </div>
  );
}

export default PlotterItemList;
