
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
    this.inputStreams = this.inputStreams.filter(
      item => item !== inputStream
    );
  }

  tokenize(inputStream: InputStream): void {
    inputStream.tokenList = [];

    let currentPos = 0;

    for (let i = 0; i < inputStream.input.length; ++i) {
      const currentSelection = inputStream.input.slice(
        currentPos,
        i + 1
      );

      const nextSelection = i < inputStream.input.length - 1
        ? inputStream.input.slice(currentPos, i + 2)
        : currentSelection;

      const currentSelectionMatchedTokens = TOKENS_DEF.filter(
        tokenDef => {
          const regExp = new RegExp(tokenDef.pattern, 'y');
          return regExp.test(currentSelection);
        }
      );

      const nextSelectionMatchedTokens = TOKENS_DEF.filter(
        tokenDef => {
          const regExp = new RegExp(tokenDef.pattern, 'y');
          return regExp.test(nextSelection);
        }
      );

      if (
        nextSelectionMatchedTokens.length &&
        currentSelection.length !== nextSelection.length
      ) {
        continue;
      }

      if (currentSelectionMatchedTokens.length) {
        let priorMatchedToken: TokenDef =
          currentSelectionMatchedTokens[0];

        for (
          let j = 1;
          j < currentSelectionMatchedTokens.length;
          ++j
        ) {
          const candidate = currentSelectionMatchedTokens[j];

          if (
            candidate.priorTo.includes(priorMatchedToken) &&
            !priorMatchedToken.priorTo.includes(candidate)
          ) {
            priorMatchedToken = candidate;
          }
        }

        inputStream.tokenList.push(
          new Token(
            priorMatchedToken.name,
            currentSelection
          )
        );
      }

      currentPos = i + 1;
    }

    inputStream.tokenList.push(EOF);
  }
}

export default Lexer;
