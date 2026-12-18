import { describe, expect, it } from 'vitest';
import {
  generateTruthTable,
  LogicSimulator,
  pinKey,
  PRESET_CIRCUITS,
  simulateCircuit,
} from '../src/engine/index.js';

describe('Event-Driven Logic Simulator', () => {
  it('matches exact 1-bit Full Adder truth table across all 8 input combinations', () => {
    const fullAdder = PRESET_CIRCUITS.find((c) => c.id === 'full_adder')!;
    const table = generateTruthTable(fullAdder);

    expect(table.rows).toHaveLength(8);
    for (const row of table.rows) {
      const [a, b, cin] = row.inputs;
      const expectedSum = (a + b + cin) & 1;
      const expectedCout = a + b + cin >= 2 ? 1 : 0;
      const outCout = row.outputs[table.outputIds[0]]; // COUT
      const outSum = row.outputs[table.outputIds[1]]; // SUM
      expect(outSum).toBe(expectedSum);
      expect(outCout).toBe(expectedCout);
    }
  });

  it('detects the static-1 hazard glitch in the hazard demo preset', () => {
    const hazard = PRESET_CIRCUITS.find((c) => c.id === 'static_hazard_demo')!;
    const snap = simulateCircuit(hazard, { durationNs: 60 });
    expect(snap.glitches.length).toBeGreaterThan(0);
    expect(snap.glitches.some((g) => g.label === 'OR_F' || g.label === 'F')).toBe(true);
  });

  it('simulates 4:1 multiplexer tree accurately', () => {
    const mux = PRESET_CIRCUITS.find((c) => c.id === 'mux_4to1')!;
    const snap = simulateCircuit(mux, {
      durationNs: 40,
      inputOverrides: { D0: 0, D1: 0, D2: 1, D3: 0, S1: 1, S0: 0 },
    });
    expect(snap.pinValues[pinKey('out_y', 'in')]).toBe(1);
  });

  it('drives 2-bit clocked counter across multiple rising edges', () => {
    const counter = PRESET_CIRCUITS.find((c) => c.id === 'binary_counter_2bit')!;
    const snap = simulateCircuit(counter, { durationNs: 120 });
    const q0History = snap.waveforms[pinKey('out_q0', 'in')] ?? [];
    const q1History = snap.waveforms[pinKey('out_q1', 'in')] ?? [];
    expect(q0History.length).toBeGreaterThanOrEqual(4);
    expect(q1History.length).toBeGreaterThanOrEqual(2);
  });

  it('terminates safely via oscillation guard on unstable ring inverter loop', () => {
    // Enable-gated ring oscillator: when EN=0, NAND output is 1; flipping EN=1 triggers oscillation
    const ring = {
      id: 'ring_osc',
      name: 'Ring Oscillator',
      description: 'Unstable feedback loop triggered by enable',
      nodes: [
        { id: 'en', type: 'INPUT' as const, label: 'EN', x: 0, y: 0, delayNs: 0, value: 0 as const },
        { id: 'nand1', type: 'NAND' as const, label: 'NAND1', x: 100, y: 0, delayNs: 2 },
        { id: 'n2', type: 'NOT' as const, label: 'INV2', x: 200, y: 0, delayNs: 2 },
        { id: 'n3', type: 'NOT' as const, label: 'INV3', x: 300, y: 0, delayNs: 2 },
      ],
      wires: [
        { id: 'w0', fromNodeId: 'en', fromPinId: 'out', toNodeId: 'nand1', toPinId: 'a' },
        { id: 'w1', fromNodeId: 'n3', fromPinId: 'out', toNodeId: 'nand1', toPinId: 'b' },
        { id: 'w2', fromNodeId: 'nand1', fromPinId: 'out', toNodeId: 'n2', toPinId: 'a' },
        { id: 'w3', fromNodeId: 'n2', fromPinId: 'out', toNodeId: 'n3', toPinId: 'a' },
      ],
    };
    const sim = new LogicSimulator(ring, { maxEvents: 200 });
    sim.runUntil(20); // settle NAND=1, INV2=0, INV3=1
    sim.setInputValue('en', 1); // unleash ring oscillation!
    const snap = sim.runUntil(1000);
    expect(snap.oscillationDetected).toBe(true);
    expect(snap.eventsProcessed).toBeGreaterThan(200);
  });
});
