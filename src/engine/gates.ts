import type { GateSpec, GateType, LogicValue } from './types.js';

/**
 * Complete gate specification catalog with physical pin geometry
 * and realistic default propagation delays (nanoseconds).
 */
export const GATE_SPECS: Record<GateType, GateSpec> = {
  INPUT: {
    type: 'INPUT',
    label: 'Toggle Input',
    shortLabel: 'IN',
    category: 'io',
    description: 'Interactive binary input switch (click to toggle 0/1).',
    defaultDelayNs: 0,
    width: 78,
    height: 44,
    inputs: [],
    outputs: [{ id: 'out', label: 'OUT', side: 'right', offsetRatio: 0.5 }],
  },
  CLOCK: {
    type: 'CLOCK',
    label: 'Clock Generator',
    shortLabel: 'CLK',
    category: 'io',
    description: 'Periodic square-wave clock generator.',
    defaultDelayNs: 0,
    width: 78,
    height: 44,
    inputs: [],
    outputs: [{ id: 'out', label: 'CLK', side: 'right', offsetRatio: 0.5 }],
  },
  CONST: {
    type: 'CONST',
    label: 'Constant',
    shortLabel: 'CONST',
    category: 'io',
    description: 'Fixed logic high (1) or low (0) rail.',
    defaultDelayNs: 0,
    width: 68,
    height: 38,
    inputs: [],
    outputs: [{ id: 'out', label: 'OUT', side: 'right', offsetRatio: 0.5 }],
  },
  OUTPUT: {
    type: 'OUTPUT',
    label: 'Probe Output',
    shortLabel: 'OUT',
    category: 'io',
    description: 'LED logic probe and waveform capture channel.',
    defaultDelayNs: 0,
    width: 78,
    height: 44,
    inputs: [{ id: 'in', label: 'IN', side: 'left', offsetRatio: 0.5 }],
    outputs: [],
  },
  BUF: {
    type: 'BUF',
    label: 'Buffer',
    shortLabel: 'BUF',
    category: 'basic',
    description: 'Non-inverting buffer with propagation delay.',
    defaultDelayNs: 2,
    width: 82,
    height: 48,
    inputs: [{ id: 'a', label: 'A', side: 'left', offsetRatio: 0.5 }],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  NOT: {
    type: 'NOT',
    label: 'NOT Gate',
    shortLabel: 'NOT',
    category: 'basic',
    description: 'Inverter: outputs the logical complement of A.',
    defaultDelayNs: 2,
    width: 82,
    height: 48,
    inputs: [{ id: 'a', label: 'A', side: 'left', offsetRatio: 0.5 }],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  AND: {
    type: 'AND',
    label: 'AND Gate',
    shortLabel: 'AND',
    category: 'basic',
    description: 'Outputs 1 only when both A and B are 1.',
    defaultDelayNs: 4,
    width: 90,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  OR: {
    type: 'OR',
    label: 'OR Gate',
    shortLabel: 'OR',
    category: 'basic',
    description: 'Outputs 1 when at least one of A or B is 1.',
    defaultDelayNs: 4,
    width: 90,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  NAND: {
    type: 'NAND',
    label: 'NAND Gate',
    shortLabel: 'NAND',
    category: 'derived',
    description: 'Universal inverted AND gate.',
    defaultDelayNs: 3,
    width: 92,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  NOR: {
    type: 'NOR',
    label: 'NOR Gate',
    shortLabel: 'NOR',
    category: 'derived',
    description: 'Universal inverted OR gate.',
    defaultDelayNs: 3,
    width: 92,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  XOR: {
    type: 'XOR',
    label: 'XOR Gate',
    shortLabel: 'XOR',
    category: 'derived',
    description: 'Outputs 1 when A and B differ.',
    defaultDelayNs: 6,
    width: 92,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  XNOR: {
    type: 'XNOR',
    label: 'XNOR Gate',
    shortLabel: 'XNOR',
    category: 'derived',
    description: 'Equivalence gate: outputs 1 when A equals B.',
    defaultDelayNs: 6,
    width: 92,
    height: 54,
    inputs: [
      { id: 'a', label: 'A', side: 'left', offsetRatio: 0.3 },
      { id: 'b', label: 'B', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  MUX2: {
    type: 'MUX2',
    label: '2:1 MUX',
    shortLabel: 'MUX',
    category: 'derived',
    description: 'Selects D0 when S=0, D1 when S=1.',
    defaultDelayNs: 5,
    width: 96,
    height: 76,
    inputs: [
      { id: 'd0', label: 'D0', side: 'left', offsetRatio: 0.22 },
      { id: 'd1', label: 'D1', side: 'left', offsetRatio: 0.5 },
      { id: 's', label: 'S', side: 'left', offsetRatio: 0.78 },
    ],
    outputs: [{ id: 'out', label: 'Y', side: 'right', offsetRatio: 0.5 }],
  },
  DFF: {
    type: 'DFF',
    label: 'D Flip-Flop',
    shortLabel: 'DFF',
    category: 'sequential',
    description: 'Rising-edge triggered D flip-flop with Q and ~Q outputs.',
    defaultDelayNs: 7,
    width: 100,
    height: 76,
    inputs: [
      { id: 'd', label: 'D', side: 'left', offsetRatio: 0.3 },
      { id: 'clk', label: 'CLK', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [
      { id: 'q', label: 'Q', side: 'right', offsetRatio: 0.3 },
      { id: 'qn', label: 'Q̅', side: 'right', offsetRatio: 0.7 },
    ],
    isSequential: true,
  },
  SRLATCH: {
    type: 'SRLATCH',
    label: 'SR Latch',
    shortLabel: 'SR',
    category: 'sequential',
    description: 'Active-high Set-Reset bistable latch.',
    defaultDelayNs: 5,
    width: 100,
    height: 76,
    inputs: [
      { id: 's', label: 'S', side: 'left', offsetRatio: 0.3 },
      { id: 'r', label: 'R', side: 'left', offsetRatio: 0.7 },
    ],
    outputs: [
      { id: 'q', label: 'Q', side: 'right', offsetRatio: 0.3 },
      { id: 'qn', label: 'Q̅', side: 'right', offsetRatio: 0.7 },
    ],
    isSequential: true,
  },
};

export const GATE_PALETTE_GROUPS: { category: GateSpec['category']; title: string; types: GateType[] }[] = [
  { category: 'io', title: 'I/O & Probes', types: ['INPUT', 'OUTPUT', 'CLOCK', 'CONST'] },
  { category: 'basic', title: 'Basic Logic', types: ['NOT', 'AND', 'OR', 'BUF'] },
  { category: 'derived', title: 'Derived & MSI', types: ['NAND', 'NOR', 'XOR', 'XNOR', 'MUX2'] },
  { category: 'sequential', title: 'Sequential', types: ['DFF', 'SRLATCH'] },
];

export function logicNot(v: LogicValue): LogicValue {
  if (v === 0) return 1;
  if (v === 1) return 0;
  return 'X';
}

export function logicAnd(a: LogicValue, b: LogicValue): LogicValue {
  if (a === 0 || b === 0) return 0;
  if (a === 1 && b === 1) return 1;
  return 'X';
}

export function logicOr(a: LogicValue, b: LogicValue): LogicValue {
  if (a === 1 || b === 1) return 1;
  if (a === 0 && b === 0) return 0;
  return 'X';
}

export function logicXor(a: LogicValue, b: LogicValue): LogicValue {
  if (a === 0 || a === 1) {
    if (b === 0 || b === 1) {
      return a === b ? 0 : 1;
    }
  }
  return 'X';
}

export function logicMux2(d0: LogicValue, d1: LogicValue, s: LogicValue): LogicValue {
  if (s === 0) return d0;
  if (s === 1) return d1;
  if (d0 === d1 && (d0 === 0 || d0 === 1)) return d0;
  return 'X';
}

/**
 * Evaluate a gate's combinational or sequential output given input pin values
 * and optional internal sequential state.
 */
export function evaluateGate(
  type: GateType,
  inputs: Record<string, LogicValue>,
  state?: { q: LogicValue; prevClk: LogicValue },
  nodeValue?: LogicValue,
): { outputs: Record<string, LogicValue>; nextState?: { q: LogicValue; prevClk: LogicValue } } {
  const a = inputs.a ?? 'X';
  const b = inputs.b ?? 'X';

  switch (type) {
    case 'INPUT':
    case 'CONST':
      return { outputs: { out: nodeValue ?? 0 } };
    case 'CLOCK':
      return { outputs: { out: nodeValue ?? 0 } };
    case 'OUTPUT':
      return { outputs: {} };
    case 'BUF':
      return { outputs: { out: a === 'Z' ? 'X' : a } };
    case 'NOT':
      return { outputs: { out: logicNot(a) } };
    case 'AND':
      return { outputs: { out: logicAnd(a, b) } };
    case 'NAND':
      return { outputs: { out: logicNot(logicAnd(a, b)) } };
    case 'OR':
      return { outputs: { out: logicOr(a, b) } };
    case 'NOR':
      return { outputs: { out: logicNot(logicOr(a, b)) } };
    case 'XOR':
      return { outputs: { out: logicXor(a, b) } };
    case 'XNOR':
      return { outputs: { out: logicNot(logicXor(a, b)) } };
    case 'MUX2':
      return {
        outputs: { out: logicMux2(inputs.d0 ?? 'X', inputs.d1 ?? 'X', inputs.s ?? 'X') },
      };
    case 'DFF': {
      const d = inputs.d ?? 0;
      const clk = inputs.clk ?? 0;
      const prevClk = state?.prevClk ?? 0;
      let q = state?.q ?? 0;
      // Rising-edge triggered
      if (prevClk === 0 && clk === 1) {
        q = d;
      }
      return {
        outputs: { q, qn: logicNot(q) },
        nextState: { q, prevClk: clk },
      };
    }
    case 'SRLATCH': {
      const s = inputs.s ?? 0;
      const r = inputs.r ?? 0;
      let q = state?.q ?? 0;
      if (s === 1 && r === 1) {
        // Forbidden/indeterminate state in active-high SR latch
        return {
          outputs: { q: 'X', qn: 'X' },
          nextState: { q: 'X', prevClk: 0 },
        };
      }
      if (s === 1 && r === 0) q = 1;
      else if (s === 0 && r === 1) q = 0;
      return {
        outputs: { q, qn: logicNot(q) },
        nextState: { q, prevClk: 0 },
      };
    }
  }
}

export function pinKey(nodeId: string, pinId: string): string {
  return `${nodeId}:${pinId}`;
}

export function formatLogicValue(v: LogicValue): string {
  return String(v);
}

/**
 * Compute absolute canvas position of a pin on a node.
 */
export function getPinPosition(
  node: { x: number; y: number; type: GateType },
  pinId: string,
): { x: number; y: number; side: 'left' | 'right' } | null {
  const spec = GATE_SPECS[node.type];
  const pin = [...spec.inputs, ...spec.outputs].find((p) => p.id === pinId);
  if (!pin) return null;
  return {
    x: pin.side === 'left' ? node.x : node.x + spec.width,
    y: node.y + spec.height * pin.offsetRatio,
    side: pin.side,
  };
}
