import InputStream from '../lexer/InputStream.ts';
import Rule from './Rule.ts';
import Tree from './Tree.ts';
import { MATH_GRAMMAR } from './Grammar.ts';


interface ParseResult {
  success: number;
  parseTree: Tree,
}

function parse(inputStream: InputStream): ParseResult {

  type State = [Rule, number, number, string];
  type StatesSet = Set<State>;


  // initializing the chart and the root variable;
  let startSet = new Set<State>();
  startSet.add([MATH_GRAMMAR[0], 0, 0, 'EOF'])
  let chart: StatesSet[] = [startSet];
  let parseTree = new Tree();

  inputStream.tokenList.forEach((token, i) => {
    if (token.type === 'EOF') {
      return {
        success: 1,
        parseTree,
      }
    }
    let currentStatesSet = chart[i];
    for (let state of currentStatesSet) {
      let [rule, at, pointer, lookahead] = state;
      let symbol = rule.rightHand[at].split('/');

      if (at === rule.rightHand.length) {
        if (inputStream.tokenList[i + 1].type === lookahead) {
          for (let pointedState of chart[pointer]) {
            let [ptRule, ptAt, ptPt, ptLookahead] = pointedState;
            if (ptRule.rightHand[ptPt] === rule.rightHand[at - 1]) {
              currentStatesSet.add([ptRule, ptAt, ptPt + 1, ptLookahead]);
            }
          }
        }
      }
      else {
        switch (symbol[0]) {
          case 'v':
            MATH_GRAMMAR.filter(rule => rule.leftHand == symbol[1]).forEach(availableProductionRule => {
              currentStatesSet.add([availableProductionRule, at, pointer, rule.rightHand[at + 1]]);
            })
            break;
          case 't':
            if (token.type == symbol[1]) {
              (chart[i + 1] ??= new Set<State>).add([rule, at + 1, pointer, lookahead])
            }
            break;
          default: ;
        }
      }
    }
    if (chart[i + 1].size === 0) {
      return {
        success: 0,
        tree: null,
      }
    }
    else if(chart[i+1].size === 1 && chart[i+1].values().next().value[0].leftHand === ''){

    }
  });

  return {
    success: 1,
    parseTree: parseTree,
  };
}

export default parse
