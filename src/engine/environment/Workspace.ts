

import type {
  ProgramNode,
  StatementNode,
} from '../compiler/AST.ts';

import SemanticAnalyzer, {
  type SemanticDiagnostic,
  type ParameterInfo,
  type SemanticSymbol,
} from '../compiler/SemanticAnalyzer.ts';

import SymbolTable, {
  type SymbolEntry,
} from './SymbolTable.ts';

import ParameterStore from './ParameterStore.ts';


export interface WorkspaceResult {
  success: boolean;
  diagnostics: SemanticDiagnostic[];
  parameters: ParameterInfo[];
  symbols: Map<string, SymbolEntry>;
}


export interface WorkspaceOptions {
  allowImplicitParameters?: boolean;
}


export default class Workspace {

  private _symbolTable: SymbolTable;
  private _parameterStore: ParameterStore;
  private semanticAnalyzer: SemanticAnalyzer;


  constructor(options: WorkspaceOptions = {}) {
    this._symbolTable = new SymbolTable();
    this._parameterStore = new ParameterStore();

    this.semanticAnalyzer = new SemanticAnalyzer({
      allowImplicitParameters:
        options.allowImplicitParameters ?? true,
    });
  }


  // ==========================================
  // Accessors
  // ==========================================

  get symbolTable(): SymbolTable {
    return this._symbolTable;
  }

  get parameterStore(): ParameterStore {
    return this._parameterStore;
  }


  // ==========================================
  // Semantic analysis
  // ==========================================

  analyze(program: ProgramNode) {
    return this.semanticAnalyzer.analyze(
      program,
      this._symbolTable.toMap()
    );
  }


  // ==========================================
  // Process and commit a program
  // ==========================================

  process(program: ProgramNode): WorkspaceResult {

    const result = this.analyze(program);

    if (!result.success) {
      return {
        success: false,
        diagnostics: result.diagnostics,
        parameters: result.parameters,
        symbols: this._symbolTable.toMap(),
      };
    }

    this.commit(program, result.symbols, result.parameters);

    return {
      success: true,
      diagnostics: result.diagnostics,
      parameters: result.parameters,
      symbols: this._symbolTable.toMap(),
    };
  }


  // ==========================================
  // Transactional commit
  // ==========================================

  private commit(
    program: ProgramNode,
    analyzedSymbols: ReadonlyMap<string, SemanticSymbol>,
    discoveredParameters: readonly ParameterInfo[],
  ): void {

    const nextSymbols = this._symbolTable.clone();
    const nextParameters = this._parameterStore.clone();

    nextSymbols.commitAnalysis(
      analyzedSymbols as ReadonlyMap<string, SymbolEntry>
    );

    nextParameters.registerMany(discoveredParameters);

    for (const statement of program.body) {
      this.commitStatement(
        statement,
        nextSymbols,
        nextParameters
      );
    }

    this._symbolTable = nextSymbols;
    this._parameterStore = nextParameters;
  }


  // ==========================================
  // Statement registration
  // ==========================================

  private commitStatement(
    statement: StatementNode,
    symbols: SymbolTable,
    parameters: ParameterStore,
  ): void {

    switch (statement.kind) {

      case 'VariableAssignment':

        symbols.defineVariable(
          statement.name,
          statement.value
        );

        parameters.delete(statement.name);

        break;


      case 'FunctionDefinition':

        symbols.defineFunction(statement);

        break;


      case 'ExpressionStatement':
      case 'ConditionStatement':
        break;
    }
  }


  // ==========================================
  // Symbol lookup
  // ==========================================

  getSymbol(name: string): SymbolEntry | undefined {
    return this._symbolTable.get(name);
  }

  hasSymbol(name: string): boolean {
    return this._symbolTable.has(name);
  }


  // ==========================================
  // Parameter management
  // ==========================================

  getParameter(name: string) {
    return this._parameterStore.get(name);
  }

  getParameterValue(name: string): number | undefined {
    return this._parameterStore.getValue(name);
  }

  setParameterValue(name: string, value: number): boolean {
    return this._parameterStore.setValue(name, value);
  }

  resetParameter(name: string): boolean {
    return this._parameterStore.reset(name);
  }

  resetParameters(): void {
    this._parameterStore.resetAll();
  }


  // ==========================================
  // Workspace management
  // ==========================================

  removeSymbol(name: string): boolean {
    const removed = this._symbolTable.delete(name);

    if (removed) {
      this._parameterStore.delete(name);
    }

    return removed;
  }

  clear(): void {
    this._symbolTable.clearUserDefined();
    this._parameterStore.clear();
  }


  // ==========================================
  // Snapshots
  // ==========================================

  getSymbols(): Map<string, SymbolEntry> {
    return this._symbolTable.toMap();
  }

  getParameters() {
    return this._parameterStore.toMap();
  }
}
