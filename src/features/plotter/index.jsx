import { useCallback, useMemo, useState } from 'react';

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

  // The sidebar owns the expression history and workspace synchronization.
  // The parent forwards current items and workspace versions to the graph.
  const [plotState, setPlotState] = useState({
    items: [],
    symbolVersion: 0,
    parameterVersion: 0,
  });

  const handleItemsChange = useCallback((items, versions = {}) => {
    setPlotState(previous => ({
      items,
      symbolVersion: versions.symbolVersion ?? previous.symbolVersion,
      parameterVersion: versions.parameterVersion ?? previous.parameterVersion + 1,
    }));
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
          items={plotState.items}
          symbolVersion={plotState.symbolVersion}
          parameterVersion={plotState.parameterVersion}
        />
      </div>
    </>
  );
}

export default Plotter;
