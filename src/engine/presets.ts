import type { Circuit } from './types.js';

/**
 * Curated library of real-world digital logic circuits ready for immediate
 * simulation, timing analysis, waveform inspection, and Verilog export.
 */
export const PRESET_CIRCUITS: Circuit[] = [
  {
    id: 'full_adder',
    name: '1-Bit Full Adder',
    description:
      'Classic combinational adder computing Sum = A ⊕ B ⊕ Cin and Carry Out with realistic propagation delays.',
    nodes: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 70, y: 70, delayNs: 0, value: 1 },
      { id: 'in_b', type: 'INPUT', label: 'B', x: 70, y: 165, delayNs: 0, value: 1 },
      { id: 'in_cin', type: 'INPUT', label: 'Cin', x: 70, y: 260, delayNs: 0, value: 0 },
      { id: 'xor1', type: 'XOR', label: 'XOR1', x: 250, y: 95, delayNs: 6, probe: true },
      { id: 'xor2', type: 'XOR', label: 'XOR2', x: 440, y: 120, delayNs: 6 },
      { id: 'and1', type: 'AND', label: 'AND1', x: 250, y: 205, delayNs: 4 },
      { id: 'and2', type: 'AND', label: 'AND2', x: 440, y: 235, delayNs: 4 },
      { id: 'or1', type: 'OR', label: 'OR1', x: 620, y: 220, delayNs: 4 },
      { id: 'out_sum', type: 'OUTPUT', label: 'SUM', x: 790, y: 125, delayNs: 0, probe: true },
      { id: 'out_cout', type: 'OUTPUT', label: 'COUT', x: 790, y: 225, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'in_a', fromPinId: 'out', toNodeId: 'xor1', toPinId: 'a' },
      { id: 'w2', fromNodeId: 'in_b', fromPinId: 'out', toNodeId: 'xor1', toPinId: 'b' },
      { id: 'w3', fromNodeId: 'xor1', fromPinId: 'out', toNodeId: 'xor2', toPinId: 'a' },
      { id: 'w4', fromNodeId: 'in_cin', fromPinId: 'out', toNodeId: 'xor2', toPinId: 'b' },
      { id: 'w5', fromNodeId: 'in_a', fromPinId: 'out', toNodeId: 'and1', toPinId: 'a' },
      { id: 'w6', fromNodeId: 'in_b', fromPinId: 'out', toNodeId: 'and1', toPinId: 'b' },
      { id: 'w7', fromNodeId: 'xor1', fromPinId: 'out', toNodeId: 'and2', toPinId: 'a' },
      { id: 'w8', fromNodeId: 'in_cin', fromPinId: 'out', toNodeId: 'and2', toPinId: 'b' },
      { id: 'w9', fromNodeId: 'and2', fromPinId: 'out', toNodeId: 'or1', toPinId: 'a' },
      { id: 'w10', fromNodeId: 'and1', fromPinId: 'out', toNodeId: 'or1', toPinId: 'b' },
      { id: 'w11', fromNodeId: 'xor2', fromPinId: 'out', toNodeId: 'out_sum', toPinId: 'in' },
      { id: 'w12', fromNodeId: 'or1', fromPinId: 'out', toNodeId: 'out_cout', toPinId: 'in' },
    ],
  },
  {
    id: 'static_hazard_demo',
    name: 'Static-1 Hazard / Glitch Demo',
    description:
      'Demonstrates a real timing glitch on F = (A & B) | (!B & C) when A=1, C=1 and B switches 1→0 due to inverter skew.',
    nodes: [
      { id: 'in_a', type: 'INPUT', label: 'A', x: 70, y: 70, delayNs: 0, value: 1 },
      { id: 'clk_b', type: 'CLOCK', label: 'B_CLK', x: 70, y: 160, delayNs: 0, value: 1, periodNs: 20 },
      { id: 'in_c', type: 'INPUT', label: 'C', x: 70, y: 255, delayNs: 0, value: 1 },
      { id: 'inv_b', type: 'NOT', label: 'INV_B', x: 250, y: 195, delayNs: 4, probe: true },
      { id: 'and_top', type: 'AND', label: 'AND_AB', x: 420, y: 90, delayNs: 4, probe: true },
      { id: 'and_bot', type: 'AND', label: 'AND_BC', x: 420, y: 215, delayNs: 4, probe: true },
      { id: 'or_out', type: 'OR', label: 'OR_F', x: 600, y: 150, delayNs: 4, probe: true },
      { id: 'out_f', type: 'OUTPUT', label: 'F', x: 770, y: 155, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'in_a', fromPinId: 'out', toNodeId: 'and_top', toPinId: 'a' },
      { id: 'w2', fromNodeId: 'clk_b', fromPinId: 'out', toNodeId: 'and_top', toPinId: 'b' },
      { id: 'w3', fromNodeId: 'clk_b', fromPinId: 'out', toNodeId: 'inv_b', toPinId: 'a' },
      { id: 'w4', fromNodeId: 'inv_b', fromPinId: 'out', toNodeId: 'and_bot', toPinId: 'a' },
      { id: 'w5', fromNodeId: 'in_c', fromPinId: 'out', toNodeId: 'and_bot', toPinId: 'b' },
      { id: 'w6', fromNodeId: 'and_top', fromPinId: 'out', toNodeId: 'or_out', toPinId: 'a' },
      { id: 'w7', fromNodeId: 'and_bot', fromPinId: 'out', toNodeId: 'or_out', toPinId: 'b' },
      { id: 'w8', fromNodeId: 'or_out', fromPinId: 'out', toNodeId: 'out_f', toPinId: 'in' },
    ],
  },
  {
    id: 'mux_4to1',
    name: '4:1 Multiplexer Tree',
    description:
      'Hierarchical 4:1 multiplexer constructed from three 2:1 MUX blocks with select lines S1 and S0.',
    nodes: [
      { id: 'd0', type: 'INPUT', label: 'D0', x: 60, y: 40, delayNs: 0, value: 0 },
      { id: 'd1', type: 'INPUT', label: 'D1', x: 60, y: 105, delayNs: 0, value: 1 },
      { id: 'd2', type: 'INPUT', label: 'D2', x: 60, y: 195, delayNs: 0, value: 0 },
      { id: 'd3', type: 'INPUT', label: 'D3', x: 60, y: 260, delayNs: 0, value: 1 },
      { id: 's0', type: 'INPUT', label: 'S0', x: 60, y: 340, delayNs: 0, value: 1 },
      { id: 's1', type: 'INPUT', label: 'S1', x: 60, y: 405, delayNs: 0, value: 0 },
      { id: 'mux0', type: 'MUX2', label: 'MUX_LO', x: 270, y: 65, delayNs: 5, probe: true },
      { id: 'mux1', type: 'MUX2', label: 'MUX_HI', x: 270, y: 215, delayNs: 5, probe: true },
      { id: 'mux2', type: 'MUX2', label: 'MUX_OUT', x: 495, y: 140, delayNs: 5 },
      { id: 'out_y', type: 'OUTPUT', label: 'Y', x: 685, y: 156, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'd0', fromPinId: 'out', toNodeId: 'mux0', toPinId: 'd0' },
      { id: 'w2', fromNodeId: 'd1', fromPinId: 'out', toNodeId: 'mux0', toPinId: 'd1' },
      { id: 'w3', fromNodeId: 's0', fromPinId: 'out', toNodeId: 'mux0', toPinId: 's' },
      { id: 'w4', fromNodeId: 'd2', fromPinId: 'out', toNodeId: 'mux1', toPinId: 'd0' },
      { id: 'w5', fromNodeId: 'd3', fromPinId: 'out', toNodeId: 'mux1', toPinId: 'd1' },
      { id: 'w6', fromNodeId: 's0', fromPinId: 'out', toNodeId: 'mux1', toPinId: 's' },
      { id: 'w7', fromNodeId: 'mux0', fromPinId: 'out', toNodeId: 'mux2', toPinId: 'd0' },
      { id: 'w8', fromNodeId: 'mux1', fromPinId: 'out', toNodeId: 'mux2', toPinId: 'd1' },
      { id: 'w9', fromNodeId: 's1', fromPinId: 'out', toNodeId: 'mux2', toPinId: 's' },
      { id: 'w10', fromNodeId: 'mux2', fromPinId: 'out', toNodeId: 'out_y', toPinId: 'in' },
    ],
  },
  {
    id: 'binary_counter_2bit',
    name: '2-Bit Synchronous Toggle Counter',
    description:
      'Clocked sequential circuit using rising-edge D flip-flops wired as toggle dividers (Q0 = f/2, Q1 = f/4).',
    nodes: [
      { id: 'clk', type: 'CLOCK', label: 'CLK', x: 70, y: 170, delayNs: 0, value: 0, periodNs: 15 },
      { id: 'dff0', type: 'DFF', label: 'FF0', x: 260, y: 90, delayNs: 6, state: { q: 0, prevClk: 0 } },
      { id: 'dff1', type: 'DFF', label: 'FF1', x: 470, y: 160, delayNs: 6, state: { q: 0, prevClk: 0 } },
      { id: 'out_q0', type: 'OUTPUT', label: 'Q0', x: 685, y: 96, delayNs: 0, probe: true },
      { id: 'out_q1', type: 'OUTPUT', label: 'Q1', x: 685, y: 166, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'clk', fromPinId: 'out', toNodeId: 'dff0', toPinId: 'clk' },
      { id: 'w2', fromNodeId: 'dff0', fromPinId: 'qn', toNodeId: 'dff0', toPinId: 'd' },
      { id: 'w3', fromNodeId: 'dff0', fromPinId: 'qn', toNodeId: 'dff1', toPinId: 'clk' },
      { id: 'w4', fromNodeId: 'dff1', fromPinId: 'qn', toNodeId: 'dff1', toPinId: 'd' },
      { id: 'w5', fromNodeId: 'dff0', fromPinId: 'q', toNodeId: 'out_q0', toPinId: 'in' },
      { id: 'w6', fromNodeId: 'dff1', fromPinId: 'q', toNodeId: 'out_q1', toPinId: 'in' },
    ],
  },
  {
    id: 'majority_voter',
    name: '3-Input Majority Voter',
    description:
      'Fault-tolerant triple modular redundancy (TMR) voter outputting 1 when at least 2 of 3 inputs agree.',
    nodes: [
      { id: 'a', type: 'INPUT', label: 'A', x: 70, y: 65, delayNs: 0, value: 1 },
      { id: 'b', type: 'INPUT', label: 'B', x: 70, y: 155, delayNs: 0, value: 0 },
      { id: 'c', type: 'INPUT', label: 'C', x: 70, y: 245, delayNs: 0, value: 1 },
      { id: 'ab', type: 'AND', label: 'AB', x: 260, y: 60, delayNs: 4 },
      { id: 'bc', type: 'AND', label: 'BC', x: 260, y: 150, delayNs: 4 },
      { id: 'ac', type: 'AND', label: 'AC', x: 260, y: 240, delayNs: 4 },
      { id: 'or1', type: 'OR', label: 'OR1', x: 445, y: 105, delayNs: 4 },
      { id: 'or2', type: 'OR', label: 'OR2', x: 605, y: 155, delayNs: 4 },
      { id: 'out_m', type: 'OUTPUT', label: 'MAJ', x: 765, y: 160, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'a', fromPinId: 'out', toNodeId: 'ab', toPinId: 'a' },
      { id: 'w2', fromNodeId: 'b', fromPinId: 'out', toNodeId: 'ab', toPinId: 'b' },
      { id: 'w3', fromNodeId: 'b', fromPinId: 'out', toNodeId: 'bc', toPinId: 'a' },
      { id: 'w4', fromNodeId: 'c', fromPinId: 'out', toNodeId: 'bc', toPinId: 'b' },
      { id: 'w5', fromNodeId: 'a', fromPinId: 'out', toNodeId: 'ac', toPinId: 'a' },
      { id: 'w6', fromNodeId: 'c', fromPinId: 'out', toNodeId: 'ac', toPinId: 'b' },
      { id: 'w7', fromNodeId: 'ab', fromPinId: 'out', toNodeId: 'or1', toPinId: 'a' },
      { id: 'w8', fromNodeId: 'bc', fromPinId: 'out', toNodeId: 'or1', toPinId: 'b' },
      { id: 'w9', fromNodeId: 'or1', fromPinId: 'out', toNodeId: 'or2', toPinId: 'a' },
      { id: 'w10', fromNodeId: 'ac', fromPinId: 'out', toNodeId: 'or2', toPinId: 'b' },
      { id: 'w11', fromNodeId: 'or2', fromPinId: 'out', toNodeId: 'out_m', toPinId: 'in' },
    ],
  },
  {
    id: 'sr_latch_demo',
    name: 'Active-High SR Latch',
    description:
      'Bistable memory element demonstrating Set, Reset, Hold, and indeterminate (X) states.',
    nodes: [
      { id: 'in_s', type: 'INPUT', label: 'S', x: 100, y: 110, delayNs: 0, value: 0 },
      { id: 'in_r', type: 'INPUT', label: 'R', x: 100, y: 210, delayNs: 0, value: 0 },
      { id: 'sr', type: 'SRLATCH', label: 'LATCH', x: 320, y: 135, delayNs: 5, state: { q: 1, prevClk: 0 } },
      { id: 'out_q', type: 'OUTPUT', label: 'Q', x: 560, y: 120, delayNs: 0, probe: true },
      { id: 'out_qn', type: 'OUTPUT', label: 'QN', x: 560, y: 205, delayNs: 0, probe: true },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'in_s', fromPinId: 'out', toNodeId: 'sr', toPinId: 's' },
      { id: 'w2', fromNodeId: 'in_r', fromPinId: 'out', toNodeId: 'sr', toPinId: 'r' },
      { id: 'w3', fromNodeId: 'sr', fromPinId: 'q', toNodeId: 'out_q', toPinId: 'in' },
      { id: 'w4', fromNodeId: 'sr', fromPinId: 'qn', toNodeId: 'out_qn', toPinId: 'in' },
    ],
  },
];

export function cloneCircuit(circuit: Circuit): Circuit {
  return JSON.parse(JSON.stringify(circuit)) as Circuit;
}
