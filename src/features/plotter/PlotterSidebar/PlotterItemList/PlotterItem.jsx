
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import ExpressionItem from './items/ExpressionItem.jsx';

import Evaluator from '../../../../engine/evaluator/Evaluator.ts';


function getParameterRange(value) {
  const radius = Math.max(10, Math.abs(value));

  const min = value - radius;
  const max = value + radius;

  const rawStep = (max - min) / 200;
  const step = Math.pow(
    10,
    Math.floor(Math.log10(rawStep))
  );

  return { min, max, step };
}


function registerParameter(workspace, name, value) {
  const range = getParameterRange(value);
  const store = workspace.parameterStore;

  store.delete(name);

  store.register(name, {
    value,
    defaultValue: value,
    min: range.min,
    max: range.max,
    step: range.step,
  });

  // The evaluator checks the symbol table before reading ParameterStore.
  workspace.symbolTable.set(name, {
    kind: 'parameter',
    defaultValue: value,
    mutable: true,
    builtin: false,
  });

  return store.get(name);
}


function ensureImplicitParameter(workspace, info) {
  const currentSymbol = workspace.getSymbol(info.name);

  if (
    currentSymbol &&
    currentSymbol.kind !== 'parameter'
  ) {
    return;
  }

  const defaultValue = Number.isFinite(info.defaultValue)
    ? info.defaultValue
    : 1;

  if (!workspace.parameterStore.has(info.name)) {
    const range = getParameterRange(defaultValue);

    workspace.parameterStore.register(info.name, {
      value: defaultValue,
      defaultValue,
      min: range.min,
      max: range.max,
      step: range.step,
    });
  }

  if (!currentSymbol) {
    workspace.symbolTable.set(info.name, {
      kind: 'parameter',
      defaultValue,
      mutable: true,
      builtin: false,
    });
  }
}


function PlotterItem({
  item,
  compiler,
  onChange,
  onRemove,
  onParameterChange,
}) {
  const { id, value } = item;

  const declarationRef = useRef(null);
  const [parameter, setParameter] = useState(null);

  const compilation = useMemo(() => {
    if (!value?.trim()) return null;

    try {
      return compiler.compile(value);
    } catch (error) {
      console.error(`[Plotter ${id}] Compilation failed:`, error);
      return null;
    }
  }, [compiler, id, value]);

  const statement = compilation?.ast?.body?.[0] ?? null;

  const nextDeclaration =
    compilation?.success &&
      statement?.kind === 'VariableAssignment'
      ? statement
      : null;

  const declarationSignature = nextDeclaration
    ? `${nextDeclaration.name}\u0000${value}`
    : null;


  // ==========================================
  // Parameter and declaration synchronization
  // ==========================================

  useLayoutEffect(() => {
    const workspace = compiler.workspace;
    const store = workspace.parameterStore;
    const evaluator = new Evaluator(workspace);

    const previousDeclaration = declarationRef.current;

    const declarationChanged =
      previousDeclaration?.signature !== declarationSignature;

    let changedWorkspace = false;
    let initialValue;

    // Evaluate a new assignment while the previous parameter is
    // still available. This also permits expressions such as b = a + 2.
    if (nextDeclaration && declarationChanged) {
      try {
        initialValue = evaluator.evaluateAt(
          nextDeclaration.value,
          'x',
          0
        );
      } catch {
        initialValue = undefined;
      }
    }

    // Remove the previous parameter if this item now declares
    // something else or is no longer a valid assignment.
    if (
      declarationChanged &&
      previousDeclaration &&
      previousDeclaration.name !== nextDeclaration?.name
    ) {
      store.delete(previousDeclaration.name);
      workspace.symbolTable.delete(previousDeclaration.name);

      changedWorkspace = true;
    }

    // Register parameters discovered by semantic analysis.
    // Do not create an implicit parameter for the variable
    // currently being explicitly assigned.
    if (compilation?.success) {
      for (const info of compilation.parameters ?? []) {
        if (info.name === nextDeclaration?.name) continue;

        const existed = store.has(info.name);

        ensureImplicitParameter(workspace, info);

        if (!existed && store.has(info.name)) {
          changedWorkspace = true;
        }
      }
    }

    // An assignment in the plotter represents a slider,
    // rather than an ordinary immutable plotted variable.
    if (
      nextDeclaration &&
      declarationChanged &&
      Number.isFinite(initialValue)
    ) {
      registerParameter(
        workspace,
        nextDeclaration.name,
        initialValue
      );

      changedWorkspace = true;
    }

    declarationRef.current = nextDeclaration
      ? {
        name: nextDeclaration.name,
        signature: declarationSignature,
      }
      : null;

    const nextParameter = nextDeclaration
      ? store.get(nextDeclaration.name) ?? null
      : null;

    setParameter(nextParameter);

    // Force the shared plotter workspace to resample its curves.
    if (changedWorkspace) {
      onParameterChange?.();
    }

  }, [
    compiler,
    compilation,
    declarationSignature,
    nextDeclaration,
    onParameterChange,
  ]);


  // ==========================================
  // Expression status
  // ==========================================

  const parseStatus = !value?.trim()
    ? 'empty'
    : compilation?.success
      ? 'valid'
      : 'invalid';


  // ==========================================
  // Source editing
  // ==========================================

  const handleUpdate = (event) => {
    onChange(id, event.target.value);
  };


  // ==========================================
  // Mathematical visual editing
  // ==========================================

  const handleMathUpdate = (source) => {
    onChange(id, source);
  };


  // ==========================================
  // Parameter editing
  // ==========================================

  const handleParameterChange = (nextValue) => {
    if (!parameter) return;

    const updated = compiler.workspace.setParameterValue(
      parameter.name,
      nextValue
    );

    if (!updated) return;

    const nextParameter = compiler.workspace.getParameter(
      parameter.name
    );

    setParameter(nextParameter);

    onParameterChange?.();
  };


  // ==========================================
  // Render
  // ==========================================

  return (
    <div className="plotter-item">

      <ExpressionItem
        id={id}
        value={value}
        handleUpdate={handleUpdate}
        parseStatus={parseStatus}
        parameter={parameter}
        onParameterChange={handleParameterChange}

        ast={
          compilation?.success
            ? compilation.ast
            : null
        }

        parameters={
          compilation?.parameters ?? []
        }

        onMathChange={handleMathUpdate}
      />

      {onRemove && (
        <button
          type="button"
          className="plotter-item-remove"
          onClick={() => onRemove(id)}
          title="Remove item"
          aria-label={`Remove item ${id}`}
        >
          ×
        </button>
      )}

    </div>
  );
}


export default PlotterItem;
