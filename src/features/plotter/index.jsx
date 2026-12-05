
import { useMemo, useState } from 'react';

import PlotterToolbar from './PlotterToolbar/';
import PlotterSidebar from './PlotterSidebar';
import PlotterSpace from './PlotterSpace';

import Compiler from '../../engine/compiler/Compiler.ts';
import Lexer from '../../engine/lexer/Lexer.ts';
import Workspace from '../../engine/environment/Workspace.ts';

function Plotter() {
  // One shared workspace for every expression on this page.
  const workspace = useMemo(
    () => new Workspace(),
    []
  );

  // One compiler instance shared between the sidebar and graph.
  const compiler = useMemo(() => {
    const instance = new Compiler(
      new Lexer(),
      workspace
    );

    // Unknown identifiers must be explicitly declared as sliders.
    instance.setAllowImplicitParameters(false);

    return instance;
  }, [workspace]);

  // The sidebar owns the expression history.
  // The parent receives the current items for graph rendering.
  const [items, setItems] = useState([]);

  return (
    <>
      <PlotterToolbar />

      <div className="plotter">
        <PlotterSidebar
          compiler={compiler}
          onItemsChange={setItems}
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
