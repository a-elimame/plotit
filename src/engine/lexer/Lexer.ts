
import { TOKENS_DEF, TokenDef, EOF } from './TokenDef.ts';
import Token from './Token.ts';
import InputStream from './InputStream.ts';

const COMPILED_TOKENS = TOKENS_DEF.map(tokenDef => ({
  tokenDef,
  regex: new RegExp(tokenDef.pattern),
}));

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

    const input = inputStream.input;
    let currentPos = 0;

    while (currentPos < input.length) {
      if (/\s/.test(input[currentPos])) {
        currentPos++;
        continue;
      }

      let longestMatch = '';
      let matchingDefinitions: TokenDef[] = [];

      for (let end = currentPos + 1; end <= input.length; end++) {
        const candidate = input.slice(currentPos, end);

        const matches = COMPILED_TOKENS
          .filter(({ regex }) => regex.test(candidate))
          .map(({ tokenDef }) => tokenDef);

        if (matches.length > 0) {
          longestMatch = candidate;
          matchingDefinitions = matches;
        }
      }

      if (!longestMatch) {
        throw new Error(
          `Unexpected character '${input[currentPos]}' at position ${currentPos}.`
        );
      }

      let selected = matchingDefinitions[0];

      for (let i = 1; i < matchingDefinitions.length; i++) {
        const candidate = matchingDefinitions[i];

        if (
          candidate.priorTo.includes(selected) &&
          !selected.priorTo.includes(candidate)
        ) {
          selected = candidate;
        }
      }

      inputStream.tokenList.push(
        new Token(selected.name, longestMatch)
      );

      currentPos += longestMatch.length;
    }

    inputStream.tokenList.push(EOF);
  }
}

export default Lexer;
