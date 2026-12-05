import { useCallback, useMemo, useState } from 'react';

import PlotterToolbar from './PlotterToolbar/';
import PlotterSidebar from './PlotterSidebar';
import PlotterSpace from './PlotterSpace';

import Compiler from '../../engine/compiler/Compiler.ts';
import Lexer from '../../engine/lexer/Lexer.ts';
import Workspace from '../../engine/environment/Workspace.ts';

function Plotter() {
  const compiler = useMemo(() => {
    const instance = new Compiler();

    instance.lexer = new Lexer();
    instance.workspace = new Workspace();

    return instance;
  }, []);

  const [items, setItems] = useState([]);

  const handleItemsChange = useCallback((nextItems) => {
    setItems(nextItems);
  }, []);

  return (
    <>
      <PlotterToolbar />

      <div className="plotter">
        <PlotterSidebar
          compiler={compiler}
          onItemsChange={handleItemsChange}
        />

        <PlotterSpace
          compiler={compiler}
          items={items}
        />
      </div>
    </>
  );
}

export default Plotter;
