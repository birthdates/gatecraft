/**
 * Boolean Expression Lexer, Recursive-Descent Parser & AST Evaluator.
 *
 * Supported syntax:
 *   Identifiers: A, B, Cin, x0, enable, ...
 *   Constants:   0, 1
 *   NOT:         !A, ~A, NOT A, A' (postfix prime)
 *   AND:         A & B, A && B, A * B, A . B, A AND B, implicit AB (single-letter? handled explicitly)
 *   XOR:         A ^ B, A XOR B
 *   OR:          A | B, A || B, A + B, A OR B
 *   Grouping:    ( ... )
 *
 * Precedence (lowest -> highest):
 *   OR  <  XOR  <  AND  <  NOT (prefix)  <  PRIMARY (with optional postfix ')
 */

export type BoolExpr =
  | { kind: 'const'; value: 0 | 1 }
  | { kind: 'var'; name: string }
  | { kind: 'not'; operand: BoolExpr }
  | { kind: 'and'; left: BoolExpr; right: BoolExpr }
  | { kind: 'or'; left: BoolExpr; right: BoolExpr }
  | { kind: 'xor'; left: BoolExpr; right: BoolExpr };

type TokenType =
  | 'IDENT'
  | 'CONST'
  | 'NOT'
  | 'PRIME'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'LPAREN'
  | 'RPAREN'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export class BooleanSyntaxError extends Error {
  public readonly pos: number;
  constructor(message: string, pos: number) {
    super(`${message} (at position ${pos})`);
    this.name = 'BooleanSyntaxError';
    this.pos = pos;
  }
}

export function tokenizeBoolean(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: ch, pos: i++ });
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ch, pos: i++ });
      continue;
    }
    if (ch === '!' || ch === '~') {
      tokens.push({ type: 'NOT', value: ch, pos: i++ });
      continue;
    }
    if (ch === "'") {
      tokens.push({ type: 'PRIME', value: ch, pos: i++ });
      continue;
    }
    if (ch === '&') {
      const two = input[i + 1] === '&';
      tokens.push({ type: 'AND', value: two ? '&&' : '&', pos: i });
      i += two ? 2 : 1;
      continue;
    }
    if (ch === '*' || ch === '.' || ch === '·') {
      tokens.push({ type: 'AND', value: ch, pos: i++ });
      continue;
    }
    if (ch === '|') {
      const two = input[i + 1] === '|';
      tokens.push({ type: 'OR', value: two ? '||' : '|', pos: i });
      i += two ? 2 : 1;
      continue;
    }
    if (ch === '+') {
      tokens.push({ type: 'OR', value: ch, pos: i++ });
      continue;
    }
    if (ch === '^' || ch === '⊕') {
      tokens.push({ type: 'XOR', value: ch, pos: i++ });
      continue;
    }
    if (ch === '0' || ch === '1') {
      tokens.push({ type: 'CONST', value: ch, pos: i++ });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) i++;
      const word = input.slice(start, i);
      const upper = word.toUpperCase();
      if (upper === 'NOT') tokens.push({ type: 'NOT', value: word, pos: start });
      else if (upper === 'AND') tokens.push({ type: 'AND', value: word, pos: start });
      else if (upper === 'OR') tokens.push({ type: 'OR', value: word, pos: start });
      else if (upper === 'XOR') tokens.push({ type: 'XOR', value: word, pos: start });
      else tokens.push({ type: 'IDENT', value: word, pos: start });
      continue;
    }

    throw new BooleanSyntaxError(`Unexpected character '${ch}'`, i);
  }

  tokens.push({ type: 'EOF', value: '', pos: input.length });
  return tokens;
}

export function parseBooleanExpression(input: string): BoolExpr {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new BooleanSyntaxError('Expression cannot be empty', 0);
  }

  const tokens = tokenizeBoolean(trimmed);
  let cursor = 0;

  const peek = () => tokens[cursor];
  const consume = () => tokens[cursor++];

  function parseOr(): BoolExpr {
    let left = parseXor();
    while (peek().type === 'OR') {
      consume();
      left = { kind: 'or', left, right: parseXor() };
    }
    return left;
  }

  function parseXor(): BoolExpr {
    let left = parseAnd();
    while (peek().type === 'XOR') {
      consume();
      left = { kind: 'xor', left, right: parseAnd() };
    }
    return left;
  }

  function parseAnd(): BoolExpr {
    let left = parseUnary();
    while (peek().type === 'AND') {
      consume();
      left = { kind: 'and', left, right: parseUnary() };
    }
    return left;
  }

  function parseUnary(): BoolExpr {
    if (peek().type === 'NOT') {
      consume();
      return { kind: 'not', operand: parseUnary() };
    }
    return parsePostfix();
  }

  function parsePostfix(): BoolExpr {
    let expr = parsePrimary();
    while (peek().type === 'PRIME') {
      consume();
      expr = { kind: 'not', operand: expr };
    }
    return expr;
  }

  function parsePrimary(): BoolExpr {
    const tok = peek();
    if (tok.type === 'CONST') {
      consume();
      return { kind: 'const', value: tok.value === '1' ? 1 : 0 };
    }
    if (tok.type === 'IDENT') {
      consume();
      return { kind: 'var', name: tok.value };
    }
    if (tok.type === 'LPAREN') {
      consume();
      const inner = parseOr();
      if (peek().type !== 'RPAREN') {
        throw new BooleanSyntaxError("Expected closing ')'", peek().pos);
      }
      consume();
      return inner;
    }
    throw new BooleanSyntaxError(
      tok.type === 'EOF'
        ? 'Unexpected end of expression'
        : `Unexpected token '${tok.value}'`,
      tok.pos,
    );
  }

  const ast = parseOr();
  if (peek().type !== 'EOF') {
    throw new BooleanSyntaxError(`Unexpected token '${peek().value}'`, peek().pos);
  }
  return ast;
}

export function extractVariables(expr: BoolExpr): string[] {
  const vars = new Set<string>();
  function walk(node: BoolExpr) {
    switch (node.kind) {
      case 'const':
        return;
      case 'var':
        vars.add(node.name);
        return;
      case 'not':
        walk(node.operand);
        return;
      case 'and':
      case 'or':
      case 'xor':
        walk(node.left);
        walk(node.right);
        return;
    }
  }
  walk(expr);
  return Array.from(vars).sort((a, b) => a.localeCompare(b));
}

export function evaluateBoolean(expr: BoolExpr, env: Record<string, 0 | 1>): 0 | 1 {
  switch (expr.kind) {
    case 'const':
      return expr.value;
    case 'var':
      return env[expr.name] ?? 0;
    case 'not':
      return evaluateBoolean(expr.operand, env) === 1 ? 0 : 1;
    case 'and':
      return evaluateBoolean(expr.left, env) === 1 && evaluateBoolean(expr.right, env) === 1
        ? 1
        : 0;
    case 'or':
      return evaluateBoolean(expr.left, env) === 1 || evaluateBoolean(expr.right, env) === 1
        ? 1
        : 0;
    case 'xor':
      return evaluateBoolean(expr.left, env) !== evaluateBoolean(expr.right, env) ? 1 : 0;
  }
}

export function formatBooleanAst(expr: BoolExpr): string {
  switch (expr.kind) {
    case 'const':
      return String(expr.value);
    case 'var':
      return expr.name;
    case 'not':
      return expr.operand.kind === 'var' || expr.operand.kind === 'const'
        ? `!${formatBooleanAst(expr.operand)}`
        : `!(${formatBooleanAst(expr.operand)})`;
    case 'and':
      return `(${formatBooleanAst(expr.left)} & ${formatBooleanAst(expr.right)})`;
    case 'or':
      return `(${formatBooleanAst(expr.left)} | ${formatBooleanAst(expr.right)})`;
    case 'xor':
      return `(${formatBooleanAst(expr.left)} ^ ${formatBooleanAst(expr.right)})`;
  }
}
