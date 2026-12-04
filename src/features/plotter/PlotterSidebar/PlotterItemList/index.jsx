
import PlotterItem from './PlotterItem.jsx';
import Lexer from '../../../../engine/lexer/Lexer.ts';
import parse from '../../../../engine/parser/Parser.ts';

const lexer = new Lexer();

function PlotterItemList() {
  return (
    <div className="plotter-item-list">

      <PlotterItem type={'expression'} lexer={lexer} parse={parse} />
    </div>
  );
}


export default PlotterItemList;
