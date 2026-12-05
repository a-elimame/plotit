import Evaluator from '../../engine/evaluator/Evaluator.ts';
import { isReservedIdentifier } from '../../engine/compiler/SemanticAnalyzer.ts';

export const IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z_0-9]*$/;

export function getSliderRange(value) {
  const numericValue = Number.isFinite(value) ? value : 1;
  const radius = Math.max(10, Math.abs(numericValue));
  const min = numericValue - radius;
  const max = numericValue + radius;

  const rawStep = (max - min) / 200;
  const step = Math.pow(10, Math.floor(Math.log10(rawStep)));

  return { min, max, step };
}

export function canRegisterSliderName(name, workspace) {
  const trimmed = String(name ?? '').trim();

  if (!IDENTIFIER_PATTERN.test(trimmed)) {
    return false;
  }

  if (isReservedIdentifier(trimmed)) {
    return false;
  }

  if (
    workspace.hasSymbol(trimmed) ||
    workspace.parameterStore.has(trimmed)
  ) {
    return false;
  }

  return true;
}

const assignmentCache = new WeakMap();

/**
 * Rebuilds user-defined workspace symbols and parameters deterministically
 * from the active manual sliders and expression items.
 *
 * Preserves current parameter slider values when an item's assignment
 * signature is unchanged across unrelated edits.
 */
export function syncWorkspace({
  compiler,
  items,
  manualSliders,
}) {
  const previousAssignments = assignmentCache.get(compiler) ?? new Map();
  const workspace = compiler.getWorkspace();
  const previousParameters = workspace.getParameters();

  workspace.clear();

  for (const slider of manualSliders) {
    const existingParam = previousParameters.get(slider.name);
    const value = existingParam ? existingParam.value : slider.value;
    const range = existingParam
      ? {
          min: existingParam.min,
          max: existingParam.max,
          step: existingParam.step,
        }
      : {
          min: slider.min,
          max: slider.max,
          step: slider.step,
        };

    workspace.parameterStore.register(slider.name, {
      value,
      defaultValue: slider.value,
      min: range.min,
      max: range.max,
      step: range.step,
    });

    workspace.symbolTable.set(slider.name, {
      kind: 'parameter',
      defaultValue: slider.value,
      mutable: true,
      builtin: false,
    });
  }

  const nextAssignments = new Map();
  const pendingItems = [...items];

  // Two passes allow expressions/definitions to resolve even if a helper
  // function or variable appears later in the list.
  for (let pass = 0; pass < 2; pass++) {
    const remaining = [];

    for (const item of pendingItems) {
      const source = item.value?.trim();
      if (!source) continue;

      let compilation;
      try {
        compilation = compiler.compile(source);
      } catch {
        continue;
      }

      if (!compilation?.success || !compilation.ast) {
        if (pass === 0) {
          remaining.push(item);
        }
        continue;
      }

      const statement = compilation.ast.body?.[0];

      if (statement?.kind === 'FunctionDefinition') {
        if (!isReservedIdentifier(statement.name)) {
          workspace.symbolTable.defineFunction(statement);
        }
        continue;
      }

      if (statement?.kind === 'VariableAssignment') {
        if (isReservedIdentifier(statement.name)) continue;

        const signature = `${statement.name}\u0000${item.value}`;
        const previousAssignment = previousAssignments.get(item.id);
        const existingParam = previousParameters.get(statement.name);

        let initialValue;
        try {
          const evaluator = new Evaluator(workspace);
          initialValue = evaluator.evaluateAt(statement.value, 'x', 0);
        } catch {
          initialValue = undefined;
        }

        if (!Number.isFinite(initialValue)) {
          if (pass === 0) {
            remaining.push(item);
          }
          continue;
        }

        const preserveExisting =
          previousAssignment?.signature === signature &&
          existingParam !== undefined;

        const value = preserveExisting
          ? existingParam.value
          : initialValue;

        const range = preserveExisting
          ? {
              min: existingParam.min,
              max: existingParam.max,
              step: existingParam.step,
            }
          : getSliderRange(initialValue);

        workspace.parameterStore.delete(statement.name);
        workspace.parameterStore.register(statement.name, {
          value,
          defaultValue: initialValue,
          min: range.min,
          max: range.max,
          step: range.step,
        });

        workspace.symbolTable.set(statement.name, {
          kind: 'parameter',
          defaultValue: initialValue,
          mutable: true,
          builtin: false,
        });

        nextAssignments.set(item.id, {
          name: statement.name,
          signature,
        });
      }
    }

    if (remaining.length === 0) break;
    pendingItems.length = 0;
    pendingItems.push(...remaining);
  }

  assignmentCache.set(compiler, nextAssignments);
  return nextAssignments;
}
