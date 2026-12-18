import { describe, expect, it } from 'vitest';
import {
  evaluateGate,
  logicAnd,
  logicMux2,
  logicNot,
  logicOr,
  logicXor,
} from '../src/engine/gates.js';

describe('4-Value Digital Logic Algebra', () => {
  it('evaluates NOT accurately including X propagation', () => {
    expect(logicNot(0)).toBe(1);
    expect(logicNot(1)).toBe(0);
    expect(logicNot('X')).toBe('X');
  });

  it('evaluates controlling values for AND and OR with unknown X', () => {
    // Controlling value 0 dominates AND
    expect(logicAnd(0, 'X')).toBe(0);
    expect(logicAnd('X', 0)).toBe(0);
    expect(logicAnd(1, 'X')).toBe('X');
    expect(logicAnd(1, 1)).toBe(1);

    // Controlling value 1 dominates OR
    expect(logicOr(1, 'X')).toBe(1);
    expect(logicOr('X', 1)).toBe(1);
    expect(logicOr(0, 'X')).toBe('X');
    expect(logicOr(0, 0)).toBe(0);
  });

  it('evaluates XOR and MUX2 including agreeing unknown-select inputs', () => {
    expect(logicXor(0, 0)).toBe(0);
    expect(logicXor(0, 1)).toBe(1);
    expect(logicXor(1, 0)).toBe(1);
    expect(logicXor(1, 1)).toBe(0);
    expect(logicXor(1, 'X')).toBe('X');

    expect(logicMux2(0, 1, 0)).toBe(0);
    expect(logicMux2(0, 1, 1)).toBe(1);
    expect(logicMux2(1, 1, 'X')).toBe(1);
    expect(logicMux2(0, 1, 'X')).toBe('X');
  });

  it('evaluates rising-edge DFF and active-high SR latch', () => {
    const rise = evaluateGate('DFF', { d: 1, clk: 1 }, { q: 0, prevClk: 0 });
    expect(rise.outputs.q).toBe(1);
    expect(rise.outputs.qn).toBe(0);

    const hold = evaluateGate('DFF', { d: 0, clk: 1 }, { q: 1, prevClk: 1 });
    expect(hold.outputs.q).toBe(1);

    const srSet = evaluateGate('SRLATCH', { s: 1, r: 0 }, { q: 0, prevClk: 0 });
    expect(srSet.outputs.q).toBe(1);

    const srForbidden = evaluateGate('SRLATCH', { s: 1, r: 1 }, { q: 1, prevClk: 0 });
    expect(srForbidden.outputs.q).toBe('X');
    expect(srForbidden.outputs.qn).toBe('X');
  });
});
