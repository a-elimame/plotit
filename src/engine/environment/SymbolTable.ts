
import type {
  ExpressionNode,
  FunctionDefinitionNode,
} from '../compiler/AST.ts';

export type SymbolKind =
  | 'variable'
  | 'function'
  | 'constant'
  | 'independent'
  | 'parameter';

export interface SymbolEntry {
  kind: SymbolKind;

  value?: number | ExpressionNode;

  definition?: FunctionDefinitionNode;

  parameters?: string[];

  minArgs?: number;
  maxArgs?: number;

  defaultValue?: number;

  builtin?: boolean;
  mutable?: boolean;
}

export default class SymbolTable {
  private symbols: Map<string, SymbolEntry>;

  constructor(
    initialSymbols: ReadonlyMap<string, SymbolEntry> = new Map()
  ) {
    this.symbols = new Map();

    for (const [name, symbol] of initialSymbols) {
      this.symbols.set(name, { ...symbol });
    }
  }

  get(name: string): SymbolEntry | undefined {
    return this.symbols.get(name);
  }

  has(name: string): boolean {
    return this.symbols.has(name);
  }

  set(name: string, symbol: SymbolEntry): void {
    this.symbols.set(name, symbol);
  }

  defineVariable(
    name: string,
    value: number | ExpressionNode
  ): void {
    this.symbols.set(name, {
      kind: 'variable',
      value,
      mutable: true,
      builtin: false,
    });
  }

  defineFunction(definition: FunctionDefinitionNode): void {
    this.symbols.set(definition.name, {
      kind: 'function',
      parameters: [...definition.parameters],
      definition,
      mutable: true,
      builtin: false,
    });
  }

  commitAnalysis(
    analyzedSymbols: ReadonlyMap<string, SymbolEntry>
  ): void {
    const updatedSymbols = new Map<string, SymbolEntry>();

    for (const [name, analyzedSymbol] of analyzedSymbols) {
      const previous = this.symbols.get(name);

      const entry: SymbolEntry =
        previous?.kind === analyzedSymbol.kind
          ? { ...previous, ...analyzedSymbol }
          : { ...analyzedSymbol };

      updatedSymbols.set(name, entry);
    }

    this.symbols = updatedSymbols;
  }

  delete(name: string): boolean {
    const symbol = this.symbols.get(name);

    if (!symbol || symbol.builtin) {
      return false;
    }

    return this.symbols.delete(name);
  }

  clearUserDefined(): void {
    for (const [name, symbol] of this.symbols) {
      if (!symbol.builtin) {
        this.symbols.delete(name);
      }
    }
  }

  entries(): IterableIterator<[string, SymbolEntry]> {
    return this.symbols.entries();
  }

  keys(): IterableIterator<string> {
    return this.symbols.keys();
  }

  values(): IterableIterator<SymbolEntry> {
    return this.symbols.values();
  }

  get size(): number {
    return this.symbols.size;
  }

  toMap(): Map<string, SymbolEntry> {
    return new Map(this.symbols);
  }

  clone(): SymbolTable {
    return new SymbolTable(this.symbols);
  }
}
