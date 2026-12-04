import { TOKENS_DEF, TokenDef, EOF } from './TokenDef.ts';
import Token from './Token.ts';
import InputStream from './InputStream.ts';




class Lexer {
  inputStreams: InputStream[];
  constructor() {
    this.inputStreams = [];
  }

  set addInputStream(inputStream: InputStream) {
    this.inputStreams.push(inputStream);
  }
  set removeInputStream(inputStream: InputStream) {
    this.inputStreams.filter(item => item != inputStream);
  }

  tokenize(inputStream: InputStream) {
    inputStream.tokenList = [];
    let currentPos: number = 0;
    for (let i = 0; i < inputStream.input.length; ++i) {
      let currentSelection: string = inputStream.input.slice(currentPos, i + 1);
      let nextSelection: string = i < inputStream.input.length - 1 ? inputStream.input.slice(currentPos, i + 2) : currentSelection;
      let currentSelectionMatchedTokens: TokenDef[] = TOKENS_DEF.filter(tokenDef => {
        const regExp = new RegExp(tokenDef.pattern, "y");
        return regExp.test(currentSelection);
      });


      let nextSelectionMatchedTokens: TokenDef[] = TOKENS_DEF.filter(tokenDef => {
        const regExp = new RegExp(tokenDef.pattern, "y");
        return regExp.test(nextSelection);
      });



      if (nextSelectionMatchedTokens.length && currentSelection.length != nextSelection.length) continue;
      if (currentSelectionMatchedTokens.length) {
        let priorMatchedToken: TokenDef = currentSelectionMatchedTokens[0];
        for (let j = 1; j < currentSelectionMatchedTokens.length; ++j) {
          if (currentSelectionMatchedTokens[j].priorTo.includes(priorMatchedToken)
            && !priorMatchedToken.priorTo.includes(currentSelectionMatchedTokens[j])) {
            priorMatchedToken = currentSelectionMatchedTokens[i];
          }
        }
        inputStream.tokenList = [...inputStream.tokenList, new Token(priorMatchedToken.name, currentSelection)]
      }
      currentPos = i + 1;
    }
    inputStream.tokenList = [...inputStream.tokenList, EOF];
  }
}




export default Lexer;
