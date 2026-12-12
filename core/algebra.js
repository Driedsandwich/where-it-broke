const operators = "+-*/^()=";
const operatorRank = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 4 };

export class AlgebraSyntaxError extends SyntaxError {
  constructor(message, offset) {
    super(message);
    this.position = offset + 1;
  }
}

function tokenize(source) {
  const tokens = [];
  const numberPattern = /(?:\d+(?:\.\d*)?|\.\d+)/y;
  for (let offset = 0; offset < source.length;) {
    const character = source[offset];
    if (/\s/u.test(character)) {
      offset += 1;
      continue;
    }
    if (tokens.length === 512) {
      throw new AlgebraSyntaxError("A line can contain at most 512 tokens.", offset);
    }
    if (operators.includes(character) || character === "x" || character === "y") {
      tokens.push({ type: character, offset });
      offset += 1;
      continue;
    }
    numberPattern.lastIndex = offset;
    const literal = numberPattern.exec(source)?.[0];
    if (literal === undefined) {
      throw new AlgebraSyntaxError(`Unexpected character ${JSON.stringify(character)}.`, offset);
    }
    const value = Number(literal);
    if (!Number.isFinite(value)) {
      throw new AlgebraSyntaxError("This number is too large to read.", offset);
    }
    tokens.push({ type: "number", value, offset });
    offset += literal.length;
  }
  tokens.push({ type: "end", offset: source.length });
  return tokens;
}

export function parseLine(source) {
  const tokens = tokenize(source);
  const variables = new Set();
  const domainBoundaries = [];
  let cursor = 0;
  const peek = () => tokens[cursor];

  function expression(minimumRank) {
    const token = tokens[cursor++];
    let left;
    if (token.type === "number") {
      left = { type: "number", value: token.value };
    } else if (token.type === "x" || token.type === "y") {
      variables.add(token.type);
      left = { type: token.type };
    } else if (token.type === "-") {
      left = { type: "negate", operand: expression(3) };
    } else if (token.type === "(") {
      left = expression(1);
      if (peek().type !== ")") {
        throw new AlgebraSyntaxError("Expected a closing parenthesis.", peek().offset);
      }
      cursor += 1;
    } else {
      throw new AlgebraSyntaxError("Expected a number, x, y, a minus sign, or an opening parenthesis.", token.offset);
    }

    while (true) {
      const next = peek().type;
      const implicit = next === "x" || next === "y" || next === "(";
      const operator = implicit ? "*" : next;
      const rank = operatorRank[operator] ?? 0;
      if (rank < minimumRank) return left;

      if (!implicit) cursor += 1;
      const right = expression(operator === "^" ? rank : rank + 1);
      if (operator === "/") domainBoundaries.push(right);
      if (operator === "^") domainBoundaries.push(left);
      left = { type: operator, left, right };
    }
  }

  const lhs = expression(1);
  let rhs = null;
  let equalsPosition;
  if (peek().type === "=") {
    equalsPosition = peek().offset + 1;
    cursor += 1;
    rhs = expression(1);
  }
  if (peek().type !== "end") {
    const message = peek().type === "="
      ? "Use only one equals sign per line."
      : "Expected an operator or the end of the line.";
    throw new AlgebraSyntaxError(message, peek().offset);
  }
  return { lhs, rhs, equalsPosition, variables: [...variables], domainBoundaries };
}

export function evaluate(node, point) {
  switch (node.type) {
    case "number": return node.value;
    case "x": return point.x;
    case "y": return point.y;
    case "negate": return -evaluate(node.operand, point);
  }

  const left = evaluate(node.left, point);
  const right = evaluate(node.right, point);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;

  switch (node.type) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/": return right === 0 ? NaN : left / right;
    case "^": return left === 0 && right <= 0 ? NaN : left ** right;
  }
}
