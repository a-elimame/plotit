
import { useMemo } from 'react';

import ExpressionItem from './items/ExpressionItem';
import InputStream from '../../../../engine/lexer/InputStream.ts';
import { V } from '../../../../engine/parser/Grammar.ts';

const ITEM_COMPONENTS = {
  EXPRESSION: ExpressionItem,
};

function getStatementType(parseTree) {
  const statement = parseTree?.children?.find(
    child => child.node === 'STATEMENT'
  );

  return statement?.children?.[0]?.node ?? null;
}

function PlotterItem({ item, parse, onChange, onRemove }) {
  const { id, value, lexer } = item;

  const parseResult = useMemo(() => {
    if (!value.trim()) return null;

    try {
      const inputStream = new InputStream(
        '',
        lexer.tokenize.bind(lexer)
      );

      inputStream.input = value;

      const result = parse(inputStream);

      const success = result?.success === true || result?.success === 1;

      console.log(`[Plotter ${id}]`, {
        input: value,
        tokens: inputStream.tokenList.map(token => ({
          type: token.type,
          lexeme: token.lexeme,
        })),
        parserResult: result,
        success,
      });

      return {
        success,
        parseTree: result?.parseTree ?? null,
      };

    } catch (error) {
      console.error(`[Plotter ${id}] Parsing exception:`, error);

      return {
        success: false,
        parseTree: null,
      };
    }
  }, [id, value, lexer, parse]);

  const parseStatus = !value.trim()
    ? 'empty'
    : parseResult?.success
      ? 'valid'
      : 'invalid';

  const statementType = parseStatus === 'valid'
    ? getStatementType(parseResult.parseTree)
    : null;

  const ItemComponent = ITEM_COMPONENTS[statementType] ?? ExpressionItem;

  console.log(`[Plotter ${id}] UI status:`, {
    parseStatus,
    statementType,
    component: ItemComponent.name,
  });

  const handleUpdate = (e) => {
    onChange(id, e.target.value);
  };

  return (
    <div className="plotter-item">

      <ItemComponent
        id={id}
        value={value}
        handleUpdate={handleUpdate}
        parseStatus={parseStatus}
        parseTree={parseResult?.parseTree ?? null}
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
