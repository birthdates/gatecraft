import { describe, expect, it } from 'vitest';
import {
  evaluateBoolean,
  generateTruthTable,
  parseBooleanExpression,
  synthesizeFromExpression,
} from '../src/engine/index.js';

describe('Boolean-to-Netlist Synthesizer', () => {
  it('synthesizes a circuit functionally identical to the source expression', () => {
    const expr = '(!A & !B & C) | (!A & B & C) | (A & B & !C) | (A & B & C)';
    const ast = parseBooleanExpression(expr);
    const { circuit, minimization } = synthesizeFromExpression(expr, 'Y');

    expect(minimization.reductionPercent).toBeGreaterThan(0);

    const table = generateTruthTable(circuit);
    expect(table.rows).toHaveLength(8);

    for (const row of table.rows) {
      const env: Record<string, 0 | 1> = {};
      table.inputLabels.forEach((lbl, idx) => {
        env[lbl] = row.inputs[idx];
      });
      const expected = evaluateBoolean(ast, env);
      const actual = row.outputs[table.outputIds[0]];
      expect(actual).toBe(expected);
    }
  });
});
