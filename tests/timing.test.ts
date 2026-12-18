import { describe, expect, it } from 'vitest';
import { analyzeTiming, PRESET_CIRCUITS } from '../src/engine/index.js';

describe('Static Timing Analysis (STA)', () => {
  it('computes exact critical path and delay for 1-bit Full Adder', () => {
    const fa = PRESET_CIRCUITS.find((c) => c.id === 'full_adder')!;
    const report = analyzeTiming(fa);

    expect(report.hasCombinationalCycle).toBe(false);
    // XOR1 (6) -> AND2 (4) -> OR1 (4) = 14 ns
    expect(report.maxDelayNs).toBe(14);
    expect(report.criticalPathLabels).toContain('XOR1');
    expect(report.criticalPathLabels).toContain('OR1');
    expect(report.maxFrequencyMHz).toBeCloseTo(1000 / 14, 1);
  });

  it('breaks cycles at sequential DFF boundaries in clocked counter', () => {
    const counter = PRESET_CIRCUITS.find((c) => c.id === 'binary_counter_2bit')!;
    const report = analyzeTiming(counter);
    expect(report.hasCombinationalCycle).toBe(false);
  });

  it('detects pure combinational cycles', () => {
    const loop = {
      id: 'comb_cycle',
      name: 'Comb Cycle',
      description: 'Invalid feedback loop',
      nodes: [
        { id: 'a', type: 'NOT' as const, label: 'N1', x: 0, y: 0, delayNs: 2 },
        { id: 'b', type: 'NOT' as const, label: 'N2', x: 100, y: 0, delayNs: 2 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'a', fromPinId: 'out', toNodeId: 'b', toPinId: 'a' },
        { id: 'w2', fromNodeId: 'b', fromPinId: 'out', toNodeId: 'a', toPinId: 'a' },
      ],
    };
    const report = analyzeTiming(loop);
    expect(report.hasCombinationalCycle).toBe(true);
    expect(report.cycleNodeIds.sort()).toEqual(['a', 'b']);
    expect(report.maxFrequencyMHz).toBeNull();
  });
});
