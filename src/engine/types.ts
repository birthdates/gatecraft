/**
 * GateCraft Core Domain Types
 * Pure TypeScript, zero DOM dependencies.
 */

/** IEEE-1164 style 4-value logic */
export type LogicValue = 0 | 1 | 'X' | 'Z';

export type GateType =
  | 'INPUT'
  | 'OUTPUT'
  | 'CLOCK'
  | 'CONST'
  | 'BUF'
  | 'NOT'
  | 'AND'
  | 'NAND'
  | 'OR'
  | 'NOR'
  | 'XOR'
  | 'XNOR'
  | 'MUX2'
  | 'DFF'
  | 'SRLATCH';

export type GateCategory = 'io' | 'basic' | 'derived' | 'sequential';

export interface PinDef {
  id: string;
  label: string;
  side: 'left' | 'right';
  /** Normalized vertical position 0..1 relative to node height */
  offsetRatio: number;
}

export interface GateSpec {
  type: GateType;
  label: string;
  shortLabel: string;
  category: GateCategory;
  description: string;
  defaultDelayNs: number;
  width: number;
  height: number;
  inputs: PinDef[];
  outputs: PinDef[];
  isSequential?: boolean;
}

export interface CircuitNode {
  id: string;
  type: GateType;
  label: string;
  x: number;
  y: number;
  /** Propagation delay in nanoseconds (inertial delay model) */
  delayNs: number;
  /** Only used for INPUT / CONST */
  value?: LogicValue;
  /** Clock half-period in nanoseconds (only for CLOCK) */
  periodNs?: number;
  /** Optional internal state for sequential elements (DFF, SRLATCH) */
  state?: {
    q: LogicValue;
    prevClk: LogicValue;
  };
  /** Optional display hint (e.g., show binary/hex group tag) */
  probe?: boolean;
}

export interface Wire {
  id: string;
  fromNodeId: string;
  fromPinId: string;
  toNodeId: string;
  toPinId: string;
}

export interface Circuit {
  id: string;
  name: string;
  description: string;
  nodes: CircuitNode[];
  wires: Wire[];
}

export interface SignalTransition {
  timeNs: number;
  value: LogicValue;
  /** True if transition was part of a narrow transient pulse (potential hazard/glitch) */
  isGlitch?: boolean;
}

export interface GlitchEvent {
  nodeId: string;
  pinId: string;
  label: string;
  startTimeNs: number;
  endTimeNs: number;
  durationNs: number;
  fromValue: LogicValue;
  pulseValue: LogicValue;
}

export interface SimulationSnapshot {
  timeNs: number;
  /** Keyed by `${nodeId}:${pinId}` */
  pinValues: Record<string, LogicValue>;
  /** Keyed by wireId */
  wireValues: Record<string, LogicValue>;
  /** Ordered waveform histories keyed by `${nodeId}:${pinId}` */
  waveforms: Record<string, SignalTransition[]>;
  /** Detected static/dynamic glitches */
  glitches: GlitchEvent[];
  /** True if simulation hit the max event limit (oscillation guard) */
  oscillationDetected: boolean;
  /** Total processed discrete events */
  eventsProcessed: number;
}

export interface TimingNodeReport {
  nodeId: string;
  label: string;
  type: GateType;
  arrivalNs: number;
  requiredNs: number;
  slackNs: number;
  isCritical: boolean;
}

export interface TimingReport {
  maxDelayNs: number;
  criticalPathNodeIds: string[];
  criticalPathWireIds: string[];
  criticalPathLabels: string[];
  nodes: Record<string, TimingNodeReport>;
  hasCombinationalCycle: boolean;
  cycleNodeIds: string[];
  /** Estimated max safe combinational frequency in MHz */
  maxFrequencyMHz: number | null;
}

export interface TruthTableRow {
  inputs: (0 | 1)[];
  outputs: Record<string, LogicValue>;
}

export interface TruthTable {
  inputIds: string[];
  inputLabels: string[];
  outputIds: string[];
  outputLabels: string[];
  rows: TruthTableRow[];
}

export interface PrimeImplicant {
  /** Bit pattern using '0', '1', '-' */
  pattern: string;
  minterms: number[];
  isEssential: boolean;
  expression: string;
}

export interface ReductionRound {
  round: number;
  groups: {
    onesCount: number;
    terms: { pattern: string; minterms: number[]; combined: boolean }[];
  }[];
}

export interface MinimizationResult {
  variables: string[];
  minterms: number[];
  dontCares: number[];
  isConstantZero: boolean;
  isConstantOne: boolean;
  rounds: ReductionRound[];
  primeImplicants: PrimeImplicant[];
  selectedImplicants: PrimeImplicant[];
  canonicalSop: string;
  minimalSop: string;
  originalLiteralCount: number;
  minimalLiteralCount: number;
  reductionPercent: number;
}
