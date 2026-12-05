
import InputStream from '../lexer/InputStream.ts';
import Rule from './Rule.ts';
import Tree from './Tree.ts';
import { MATH_GRAMMAR, V } from './Grammar.ts';

interface ParseResult {
  success: boolean;
  parseTree: Tree | null;
}

type State = [Rule, number, number, string, Tree];
type StatesSet = Map<string, State>;

function parse(inputStream: InputStream): ParseResult {
  // Initialize the chart and the root state.
  const startSet = new Map<string, State>();

  const startRule = MATH_GRAMMAR[0];
  const startStateTree = new Tree(startRule.leftHand, []);

  const startState: State = [
    startRule,
    0,
    0,
    'EOF',
    startStateTree,
  ];

  addState(startSet, startState);

  const chart: StatesSet[] = Array.from(
    { length: inputStream.tokenList.length + 1 },
    () => new Map<string, State>(),
  );

  chart[0] = startSet;

  // Earley parsing.
  for (let i = 0; i < inputStream.tokenList.length; ++i) {
    const token = inputStream.tokenList[i];
    const currentStatesSet = chart[i];

    for (const [stateKey, state] of currentStatesSet) {
      const [rule, at, pointer, lookahead, tree] = state;

      // Completer.
      if (at === rule.rightHand.length) {
        if (token.type === lookahead) {
          for (const [pointedStateKey, pointedState] of chart[pointer]) {
            if (
              pointedState[0].rightHand[pointedState[1]] ===
              V(rule.leftHand)
            ) {
              const [
                ptRule,
                ptAt,
                ptPt,
                ptLookahead,
                ptTree,
              ] = pointedState;

              const completedTree = new Tree(
                ptTree.node,
                [...ptTree.children, tree],
              );

              addState(currentStatesSet, [
                ptRule,
                ptAt + 1,
                ptPt,
                ptLookahead,
                completedTree,
              ]);
            }
          }
        }

        continue;
      }

      const symbol = rule.rightHand[at].split('/');

      switch (symbol[0]) {
        // Predictor.
        case 'v': {
          const availableProductions = MATH_GRAMMAR.filter(
            production => production.leftHand === symbol[1],
          );

          for (const production of availableProductions) {
            const nextSymbol = rule.rightHand[at + 1];

            const predictedLookahead = nextSymbol
              ? nextSymbol.split('/')[1]
              : lookahead;

            addState(currentStatesSet, [
              production,
              0,
              i,
              predictedLookahead,
              new Tree(symbol[1], []),
            ]);
          }

          break;
        }

        // Scanner.
        case 't': {
          if (token.type === symbol[1]) {
            const terminalTree = new Tree(
              `${symbol[1]}(${token.lexeme})`,
              [],
            );

            const nextTree = new Tree(
              tree.node,
              [...tree.children, terminalTree],
            );

            addState(chart[i + 1], [
              rule,
              at + 1,
              pointer,
              lookahead,
              nextTree,
            ]);
          }

          break;
        }

        default:
          break;
      }
    }

    // No states survived this input token.
    // This is an ordinary parse failure, especially during live typing.
    if (chart[i + 1].size === 0) {
      return {
        success: false,
        parseTree: null,
      };
    }
  }

  // Check whether the start production completed successfully.
  const finalSet = chart[inputStream.tokenList.length];

  const acceptedState = [...finalSet.values()].find(
    ([rule, dot, origin, lookahead]) =>
      rule === startRule &&
      dot === startRule.rightHand.length &&
      origin === 0 &&
      lookahead === 'EOF',
  );

  return {
    success: acceptedState !== undefined,
    parseTree: acceptedState?.[4] ?? null,
  };
}

const rulesIds = new Map(
  MATH_GRAMMAR.map((rule, index) => [rule, index]),
);

function addState(set: StatesSet, state: State): void {
  const key = `${rulesIds.get(state[0])}:${state[1]}:${state[2]}:${state[3]}`;

  if (!set.has(key)) {
    set.set(key, state);
  }
}

export default parse;
