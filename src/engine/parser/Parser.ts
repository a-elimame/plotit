import InputStream from '../lexer/InputStream.ts';
import Rule from './Rule.ts';
import Tree from './Tree.ts';
import { MATH_GRAMMAR, V, T } from './Grammar.ts';


interface ParseResult {
  success: boolean;
  parseTree: Tree | null,
}


type State = [Rule, number, number, string, Tree];
type StatesSet = Map<string, State>;

function parse(inputStream: InputStream): ParseResult {



  // initializing the chart and the root state;
  let startSet = new Map<string, State>();
  let startStateTree = new Tree(MATH_GRAMMAR[0].leftHand, []);
  const startState: State = [MATH_GRAMMAR[0], 0, 0, 'EOF', startStateTree];
  addState(startSet, startState);
  let chart: StatesSet[] = Array.from(
    { length: inputStream.tokenList.length + 1 },
    () => new Map(),
  );

  chart[0] = startSet;

  for (let i = 0; i < inputStream.tokenList.length; ++i) {
    let token = inputStream.tokenList[i];

    let currentStatesSet = chart[i];
    for (let [stateKey, state] of currentStatesSet) {
      let [rule, at, pointer, lookahead, tree] = state;
      if (at === rule.rightHand.length) {
        if (token.type === lookahead) {
          for (let [pointedStateKey, pointedState] of chart[pointer]) {
            if (
              pointedState[0].rightHand[pointedState[1]] === V(rule.leftHand)
            ) {
              let [ptRule, ptAt, ptPt, ptLookahead, ptTree] = pointedState;
              addState(currentStatesSet, [ptRule, ptAt + 1, ptPt, ptLookahead, new Tree(ptTree.node, [...ptTree.children, tree])]);
            }
          }
        }
        continue;
      }

      let symbol = rule.rightHand[at].split('/');
      switch (symbol[0]) {
        case 'v':
          MATH_GRAMMAR.filter(rule => rule.leftHand == symbol[1]).forEach(availableProductionRule => {

            const nextSymbol = rule.rightHand[at + 1];

            const predictedLookahead = nextSymbol
              ? nextSymbol.split('/')[1]
              : lookahead;
            addState(chart[i], [availableProductionRule, 0, i, predictedLookahead, new Tree(symbol[1], [])]);
          })
          break;
        case 't':
          if (token.type == symbol[1]) {
            addState(chart[i + 1], [rule, at + 1, pointer, lookahead, new Tree(tree.node, [...tree.children, new Tree(`${symbol[1]}(${token.lexeme})`, [])])]);
          }
          break;
        default: ;
      }
    }
    if (chart[i + 1].size === 0) {
      console.error('EARLEY DEAD END:', {
        position: i,
        token,
        activeStates: [...currentStatesSet.values()].map(
          ([rule, dot, origin, lookahead]) => ({
            production: `${rule.leftHand} -> ${rule.rightHand.join(' ')}`,
            dot,
            origin,
            lookahead,
            expected: rule.rightHand[dot] ?? 'COMPLETED',
          })
        ),
      });
      return {
        success: false,
        parseTree: null,
      }
    }
  }


  const finalSet = chart[inputStream.tokenList.length];
  const startRule = MATH_GRAMMAR[0];

  const accepted = [...finalSet.values()].some(([rule, dot, origin, lookahead, tree]) => {
    return rule === startRule && dot === startRule.rightHand.length && origin === 0 && lookahead === 'EOF'
  });

  const parseTree = accepted ? [...finalSet.values()].filter(state => state[0] === startRule)[0][4] : null;

  return {
    success: accepted,
    parseTree: parseTree,
  };
}


let rulesIds = new Map(
  MATH_GRAMMAR.map((rule, index) => [rule, index])
);

function addState(set: StatesSet, state: State): void {
  const key = `${rulesIds.get(state[0])}:${state[1]}:${state[2]}:${state[3]}`;

  if (!set.has(key)) {
    set.set(key, state);
  }
}

export default parse
