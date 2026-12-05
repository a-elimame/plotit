
import Lexer from '../lexer/Lexer.ts';
import InputStream from '../lexer/InputStream.ts';

import parse from '../parser/Parser.ts';
import Tree from '../parser/Tree.ts';

import treeToAST from './TreeToAST.ts';

import type {
  ProgramNode,
} from './AST.ts';

import Workspace from '../environment/Workspace.ts';

import SemanticAnalyzer, {
  type SemanticDiagnostic,
  type ParameterInfo,
} from './SemanticAnalyzer.ts';

import Evaluator, {
  type EvaluationValue,
  type EvaluationDiagnostic,
} from '../evaluator/Evaluator.ts';


/* ==========================================
   Compiler diagnostics
========================================== */

export interface CompilerDiagnostic {
  stage: 'lexer' | 'parser' | 'compiler' | 'semantic' | 'evaluator';
  code: string;
  message: string;
  symbol?: string;
}


/* ==========================================
   Compilation result
========================================== */

export interface CompilationResult {
  success: boolean;
  source: string;

  parseTree: Tree | null;
  ast: ProgramNode | null;

  diagnostics: CompilerDiagnostic[];
  parameters: ParameterInfo[];
}


/* ==========================================
   Execution result
========================================== */

export interface ExecutionResult {
  success: boolean;

  value?: EvaluationValue;
  values: EvaluationValue[];

  parseTree: Tree | null;
  ast: ProgramNode | null;
  diagnostics: CompilerDiagnostic[];
  parameters: ParameterInfo[];
}


/* ==========================================
   Compiler
========================================== */

export default class Compiler {

  private lexer: Lexer;
  private workspace: Workspace;
  private evaluator: Evaluator;
  private semanticAnalyzer: SemanticAnalyzer;


  constructor(
    lexer: Lexer,
    workspace: Workspace
  ) {
    this.lexer = lexer;
    this.workspace = workspace;
    this.evaluator = new Evaluator(workspace);

    this.semanticAnalyzer = new SemanticAnalyzer({
      allowImplicitParameters: true,
    });
  }


  /* ========================================
     Semantic analyzer configuration
  ======================================== */

  setAllowImplicitParameters(allow: boolean): void {
    this.semanticAnalyzer = new SemanticAnalyzer({
      allowImplicitParameters: allow,
    });
  }


  /* ========================================
     Compilation pipeline
  ======================================== */

  compile(source: string): CompilationResult {
    const failure = (
      stage: CompilerDiagnostic['stage'],
      code: string,
      message: string,
    ): CompilationResult => ({
      success: false,
      source,
      parseTree: null,
      ast: null,
      diagnostics: [{ stage, code, message }],
      parameters: [],
    });


    if (!source.trim()) {
      return failure(
        'lexer',
        'EMPTY_INPUT',
        'Input cannot be empty.'
      );
    }

    // ======================================
    // 1. Lexer
    // ======================================

    let inputStream: InputStream;

    try {
      inputStream = new InputStream(
        '',
        this.lexer.tokenize.bind(this.lexer)
      );

      inputStream.input = source;

    } catch (error) {
      return failure(
        'lexer',
        'LEXICAL_ERROR',
        error instanceof Error
          ? error.message
          : 'An unknown lexical error occurred.'
      );
    }

    // ======================================
    // 2. Earley parser
    // ======================================

    let parserResult;

    try {
      parserResult = parse(inputStream);

    } catch (error) {
      return failure(
        'parser',
        'PARSER_ERROR',
        error instanceof Error
          ? error.message
          : 'An unknown parsing error occurred.'
      );
    }

    if (!parserResult.success || !parserResult.parseTree) {
      return failure(
        'parser',
        'SYNTAX_ERROR',
        'The input does not match the mathematical grammar.'
      );
    }


    const parseTree = parserResult.parseTree;


    // ======================================
    // 3. Concrete tree -> AST
    // ======================================

    let ast: ProgramNode;

    try {
      ast = treeToAST(parseTree);
    } catch (error) {
      return {
        success: false,
        source,
        parseTree,
        ast: null,
        diagnostics: [{
          stage: 'compiler',
          code: 'AST_CONSTRUCTION_ERROR',
          message: error instanceof Error
            ? error.message
            : 'Failed to construct the AST.',
        }],
        parameters: [],
      };
    }


    // ======================================
    // 4. Semantic analysis
    // ======================================

    const semanticResult = this.semanticAnalyzer.analyze(
      ast,
      this.workspace.symbolTable.toMap()
    );

    if (!semanticResult.success) {
      return {
        success: false,
        source,
        parseTree,
        ast,
        diagnostics: semanticResult.diagnostics.map(
          diagnostic => this.convertDiagnostic(diagnostic)
        ),
        parameters: semanticResult.parameters,
      };
    }

    // ======================================
    // Compilation succeeded
    // ======================================

    return {
      success: true,
      source,
      parseTree,
      ast,
      diagnostics: [],
      parameters: semanticResult.parameters,
    };
  }


  /* ========================================
     Execute compiled program
  ======================================== */

  execute(compilation: CompilationResult): ExecutionResult {
    if (!compilation.success || !compilation.ast) {
      return {
        success: false,
        values: [],
        parseTree: compilation.parseTree,
        ast: compilation.ast,
        diagnostics: compilation.diagnostics,
        parameters: compilation.parameters,
      };
    }


    // Recheck semantic validity against the current workspace.
    const semanticResult = this.semanticAnalyzer.analyze(
      compilation.ast,
      this.workspace.symbolTable.toMap()
    );

    if (!semanticResult.success) {
      return {
        success: false,
        values: [],
        parseTree: compilation.parseTree,
        ast: compilation.ast,
        diagnostics: semanticResult.diagnostics.map(
          diagnostic => this.convertDiagnostic(diagnostic)
        ),
        parameters: semanticResult.parameters,
      };
    }


    // Snapshot workspace state so failed evaluations do not leave
    // partial mutations (e.g. undefined variables from `b := 1/0`).
    const previousSymbols = this.workspace.symbolTable.clone();
    const previousParameters = this.workspace.parameterStore.clone();

    // Register discovered implicit parameters needed for evaluation,
    // without clobbering existing variable/parameter values before RHS runs.
    for (const parameter of semanticResult.parameters) {
      if (!this.workspace.symbolTable.has(parameter.name)) {
        this.workspace.symbolTable.set(parameter.name, {
          kind: 'parameter',
          defaultValue: parameter.defaultValue,
          mutable: true,
          builtin: false,
        });
      }
      this.workspace.parameterStore.register(parameter.name, {
        defaultValue: parameter.defaultValue,
      });
    }


    // ======================================
    // Numerical evaluation
    // ======================================

    const evaluationResult = this.evaluator.evaluate(
      compilation.ast
    );

    if (!evaluationResult.success) {
      this.workspace.symbolTable.commitAnalysis(previousSymbols.toMap());
      this.workspace.parameterStore.clear();
      for (const [, param] of previousParameters.entries()) {
        this.workspace.parameterStore.register(param.name, param);
      }

      return {
        success: false,
        values: evaluationResult.values,
        parseTree: compilation.parseTree,
        ast: compilation.ast,
        diagnostics: evaluationResult.error
          ? [this.convertEvaluationDiagnostic(
            evaluationResult.error
          )]
          : [],
        parameters: semanticResult.parameters,
      };
    }

    // Ensure non-builtin analyzed symbols (e.g. builtins cache) don't drop
    // values set during evaluateStatement.
    for (const [name, symbol] of semanticResult.symbols) {
      if (!this.workspace.symbolTable.has(name)) {
        this.workspace.symbolTable.set(name, { ...symbol });
      }
    }

    return {
      success: true,
      value: evaluationResult.value,
      values: evaluationResult.values,
      parseTree: compilation.parseTree,
      ast: compilation.ast,
      diagnostics: [],
      parameters: semanticResult.parameters,
    };
  }


  /* ========================================
     Compile and execute in one operation
  ======================================== */

  run(source: string): ExecutionResult {

    const compilation = this.compile(source);

    if (!compilation.success) {
      return {
        success: false,
        values: [],
        parseTree: compilation.parseTree,
        ast: compilation.ast,
        diagnostics: compilation.diagnostics,
        parameters: compilation.parameters,
      };
    }

    return this.execute(compilation);
  }


  /* ========================================
     Diagnostic conversion
  ======================================== */

  private convertDiagnostic(
    diagnostic: SemanticDiagnostic
  ): CompilerDiagnostic {

    return {
      stage: 'semantic',
      code: diagnostic.code,
      message: diagnostic.message,
      symbol: diagnostic.symbol,
    };
  }


  private convertEvaluationDiagnostic(
    diagnostic: EvaluationDiagnostic
  ): CompilerDiagnostic {

    return {
      stage: 'evaluator',
      code: diagnostic.code,
      message: diagnostic.message,
    };
  }


  /* ========================================
     Workspace access
  ======================================== */

  getWorkspace(): Workspace {
    return this.workspace;
  }

  getEvaluator(): Evaluator {
    return this.evaluator;
  }
}
