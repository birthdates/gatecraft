import { describe, expect, it } from 'vitest';
import {
  buildKarnaughMap,
  evaluateBoolean,
  minimizeExpression,
  minimizeMinterms,
  parseBooleanExpression,
} from '../src/engine/index.js';

describe('Quine-McCluskey Boolean Minimizer & K-Map', () => {
  it('simplifies redundant majority-like SOP expression cleanly', () => {
    const expr = '(!A & B & C) | (A & !B & C) | (A & B & !C) | (A & B & C)';
    const res = minimizeExpression(expr);

    expect(res.minterms).toEqual([3, 5, 6, 7]);
    expect(res.minimalLiteralCount).toBe(6);
    expect(res.reductionPercent).toBe(50);

    // Exhaustively prove equivalence over all 8 truth assignments
    const origAst = parseBooleanExpression(expr);
    const minAst = parseBooleanExpression(res.minimalSop);
    for (let m = 0; m < 8; m++) {
      const env = {
        A: ((m >> 2) & 1) as 0 | 1,
        B: ((m >> 1) & 1) as 0 | 1,
        C: (m & 1) as 0 | 1,
      };
      expect(evaluateBoolean(minAst, env)).toBe(evaluateBoolean(origAst, env));
    }
  });

  it('handles tautology (constant 1) and contradiction (constant 0)', () => {
    const one = minimizeExpression('A | !A');
    expect(one.isConstantOne).toBe(true);
    expect(one.minimalSop).toBe('1');

    const zero = minimizeExpression('A & !A');
    expect(zero.isConstantZero).toBe(true);
    expect(zero.minimalSop).toBe('0');
  });

  it('uses don-t cares to achieve smaller minimal cover', () => {
    const res = minimizeMinterms(['A', 'B', 'C'], [0, 2, 5, 7], [1, 3, 4, 6]);
    expect(res.isConstantOne).toBe(true);
    expect(res.minimalSop).toBe('1');
  });

  it('builds Gray-code Karnaugh Map for 4 variables', () => {
    const kmap = buildKarnaughMap(['A', 'B', 'C', 'D'], [0, 2, 8, 10]);
    expect(kmap).not.toBeNull();
    expect(kmap!.rowLabels).toEqual(['00', '01', '11', '10']);
    expect(kmap!.colLabels).toEqual(['00', '01', '11', '10']);
    expect(kmap!.cells[0][0].value).toBe(1); // m0
    expect(kmap!.cells[0][3].value).toBe(1); // m2
    expect(kmap!.cells[3][0].value).toBe(1); // m8
    expect(kmap!.cells[3][3].value).toBe(1); // m10
  });
});
