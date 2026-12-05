import { useMemo } from 'react';

import ExpressionItem from './items/ExpressionItem.jsx';
import { getExpressionColor } from '../../expressionColors.js';
import { IDENTIFIER_PATTERN } from '../../workspaceSync.js';

import Evaluator from '../../../../engine/evaluator/Evaluator.ts';
import { isReservedIdentifier } from '../../../../engine/compiler/SemanticAnalyzer.ts';

// ==========================================
// AST inspection
// ==========================================

function getVariableName(variable) {
  if (typeof variable === 'string') return variable;

  return variable?.name ?? null;
}

/**
 * Determines whether an AST node depends on the graph variable x.
 *
 * Local variables introduced by sums, products and definite
 * integrals do not count as free references to the graph variable.
 */
function dependsOnX(node, boundVariables = new Set()) {
  if (!node || typeof node !== 'object') return false;

  switch (node.kind) {
    case 'NumberLiteral':
      return false;

    case 'Identifier':
      return (
        node.name === 'x' &&
        !boundVariables.has('x')
      );

    case 'FunctionDefinition':
      return false;

    case 'ExpressionStatement':
      return dependsOnX(node.expression, boundVariables);

    case 'Program':
      return (node.body ?? []).some(
        child => dependsOnX(child, boundVariables)
      );

    case 'UnaryExpression':
      return dependsOnX(node.operand, boundVariables);

    case 'BinaryExpression':
    case 'Comparison':
      return (
        dependsOnX(node.left, boundVariables) ||
        dependsOnX(node.right, boundVariables)
      );

    case 'FunctionCall':
      return (node.arguments ?? []).some(
        argument => dependsOnX(argument, boundVariables)
      );

    case 'Factorial':
      return dependsOnX(node.operand, boundVariables);

    case 'IndexExpression':
      return (
        dependsOnX(node.object, boundVariables) ||
        dependsOnX(node.index, boundVariables)
      );

    case 'SummationExpression':
    case 'FiniteProductExpression':
    case 'DefiniteIntegral': {
      const variable = getVariableName(node.variable);

      const boundsDependOnX =
        dependsOnX(node.lowerBound, boundVariables) ||
        dependsOnX(node.upperBound, boundVariables);

      const localVariables = new Set(boundVariables);

      if (variable) {
        localVariables.add(variable);
      }

      return (
        boundsDependOnX ||
        dependsOnX(node.expression, localVariables)
      );
    }

    case 'IndefiniteIntegral': {
      const variable = getVariableName(node.variable);

      if (variable === 'x') return true;

      return dependsOnX(node.expression, boundVariables);
    }

    case 'Derivative': {
      const variable = getVariableName(node.variable);

      if (variable === 'x') return true;

      return dependsOnX(node.expression, boundVariables);
    }

    case 'ConditionStatement':
      return dependsOnX(
        node.condition ?? node.comparison,
        boundVariables
      );

    case 'VariableAssignment':
      return dependsOnX(node.value, boundVariables);

    default:
      return false;
  }
}

// ==========================================
// Scalar result evaluation
// ==========================================

function evaluateScalarNode(node, workspace) {
  if (!node || dependsOnX(node)) {
    return { value: null, error: null };
  }

  try {
    const evaluator = new Evaluator(workspace);

    const result = node.kind === 'Comparison'
      ? evaluator.evaluateComparison(node)
      : evaluator.evaluateAt(node, 'x', 0);

    if (typeof result === 'boolean') {
      return { value: result, error: null };
    }

    if (
      typeof result === 'number' &&
      Number.isFinite(result)
    ) {
      return { value: result, error: null };
    }

    return { value: null, error: null };
  } catch (error) {
    return {
      value: null,
      error: error instanceof Error ? error.message : null,
    };
  }
}

// ==========================================
// Component
// ==========================================

function PlotterItem({
  item,
  compiler,
  symbolVersion = 0,
  parameterVersion = 0,
  onChange,
  onRemove,
  onAddSlider,
  onParameterChange,
}) {
  const { id, value } = item;

  const workspace = compiler.getWorkspace();

  // ==========================================
  // Compilation
  // ==========================================

  const compilation = useMemo(() => {
    if (!value?.trim()) return null;

    try {
      return compiler.compile(value);
    } catch (error) {
      console.error(`[Plotter ${id}] Compilation failed:`, error);
      return null;
    }
    // symbolVersion triggers recompilation when workspace symbols change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    compiler,
    id,
    value,
    symbolVersion,
  ]);

  const statement = compilation?.ast?.body?.[0] ?? null;

  const expressionNode =
    statement?.kind === 'ExpressionStatement'
      ? statement.expression
      : statement?.kind === 'ConditionStatement'
        ? (statement.condition ?? statement.comparison ?? null)
        : null;

  const assignmentDeclaration =
    compilation?.success &&
    statement?.kind === 'VariableAssignment'
      ? statement
      : null;

  const parameter = assignmentDeclaration
    ? workspace.getParameter(assignmentDeclaration.name) ?? null
    : null;

  // ==========================================
  // Undefined identifier detection
  // ==========================================

  const undefinedDiagnostic = compilation?.diagnostics?.find(
    diagnostic => {
      if (
        diagnostic.stage !== 'semantic' ||
        diagnostic.code !== 'UNDEFINED_IDENTIFIER' ||
        typeof diagnostic.symbol !== 'string'
      ) {
        return false;
      }

      const name = diagnostic.symbol.trim();

      if (!IDENTIFIER_PATTERN.test(name)) {
        return false;
      }

      if (isReservedIdentifier(name)) {
        return false;
      }

      return !workspace.hasSymbol(name);
    }
  ) ?? null;

  const undefinedParameter = undefinedDiagnostic?.symbol ?? null;

  const compileErrorMessage = undefinedDiagnostic
    ? `Undefined identifier "${undefinedParameter}".`
    : compilation?.diagnostics?.[0]?.message ?? '';

  // ==========================================
  // Scalar result
  // ==========================================

  // Re-evaluate scalar values whenever compilation or parameterVersion changes.
  const scalarEvaluation = useMemo(() => {
    if (!compilation?.success || !expressionNode) {
      return { value: null, error: null };
    }

    return evaluateScalarNode(expressionNode, workspace);
    // parameterVersion ensures slider drags recompute scalar results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compilation, expressionNode, workspace, parameterVersion]);

  const computedValue = scalarEvaluation.value;
  const runtimeErrorMessage = scalarEvaluation.error;

  const isFunctionValuedDerivative =
    expressionNode?.kind === 'Derivative' &&
    dependsOnX(expressionNode);

  // ==========================================
  // Add an undefined identifier as a slider
  // ==========================================

  const handleAddSlider = () => {
    if (!undefinedParameter || !onAddSlider) return;

    onAddSlider(undefinedParameter);
  };

  // ==========================================
  // Expression status
  // ==========================================

  const hasRuntimeError = Boolean(
    compilation?.success &&
    expressionNode &&
    !dependsOnX(expressionNode) &&
    runtimeErrorMessage
  );

  const parseStatus = !value?.trim()
    ? 'empty'
    : compilation?.success && !hasRuntimeError
      ? 'valid'
      : 'invalid';

  const errorMessage = compileErrorMessage || runtimeErrorMessage || '';

  // ==========================================
  // Source editing
  // ==========================================

  const handleUpdate = event => {
    onChange(id, event.target.value);
  };

  const handleMathUpdate = source => {
    onChange(id, source);
  };

  // ==========================================
  // Parameter editing
  // ==========================================

  const handleParameterChange = nextValue => {
    if (!parameter) return;

    const updated = workspace.setParameterValue(
      parameter.name,
      nextValue
    );

    if (!updated) return;

    onParameterChange?.();
  };

  // ==========================================
  // Render
  // ==========================================

  return (
    <div
      className="plotter-item"
      style={{ '--expression-accent': getExpressionColor(id) }}
    >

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

        undefinedParameter={undefinedParameter}
        errorMessage={errorMessage}
        onAddSlider={handleAddSlider}

        computedValue={computedValue}
        isDerivative={isFunctionValuedDerivative}
        derivativeVariable={
          expressionNode?.kind === 'Derivative'
            ? getVariableName(expressionNode.variable)
            : null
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
