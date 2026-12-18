import { describe, expect, it } from 'vitest';
import {
  BooleanSyntaxError,
  evaluateBoolean,
  extractVariables,
  parseBooleanExpression,
} from '../src/engine/booleanParser.js';

describe('Boolean Expression Parser & Evaluator', () => {
  it('respects operator precedence (NOT > AND > XOR > OR)', () => {
    const ast = parseBooleanExpression('A | B & !C');
    expect(extractVariables(ast)).toEqual(['A', 'B', 'C']);
    expect(evaluateBoolean(ast, { A: 0, B: 1, C: 0 })).toBe(1);
    expect(evaluateBoolean(ast, { A: 0, B: 1, C: 1 })).toBe(0);
    expect(evaluateBoolean(ast, { A: 1, B: 0, C: 1 })).toBe(1);
  });

  it('supports postfix prime negation and keyword operators', () => {
    const ast = parseBooleanExpression("(A' AND B) OR (A XOR C)");
    expect(evaluateBoolean(ast, { A: 0, B: 1, C: 0 })).toBe(1);
    expect(evaluateBoolean(ast, { A: 1, B: 1, C: 1 })).toBe(0);
    expect(evaluateBoolean(ast, { A: 1, B: 1, C: 0 })).toBe(1);
  });

  it('throws BooleanSyntaxError with position for invalid syntax', () => {
    expect(() => parseBooleanExpression('')).toThrow(BooleanSyntaxError);
    expect(() => parseBooleanExpression('(A & B')).toThrow(BooleanSyntaxError);
    expect(() => parseBooleanExpression('A @ B')).toThrow(BooleanSyntaxError);
  });
});
