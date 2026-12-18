import { evaluateGate, GATE_SPECS, pinKey } from './gates.js';
import { MinHeap } from './minHeap.js';
import type {
  Circuit,
  CircuitNode,
  GlitchEvent,
  LogicValue,
  SignalTransition,
  SimulationSnapshot,
  Wire,
} from './types.js';

interface SimEvent {
  timeNs: number;
  seq: number;
  nodeId: string;
  pinId: string;
  value: LogicValue;
  /** True for self-scheduled CLOCK toggles */
  isClockToggle?: boolean;
}

export interface SimulateOptions {
  /** Maximum simulation time to advance to (default 100ns) */
  durationNs?: number;
  /** Threshold below which a transient pulse is flagged as a glitch (default 6ns) */
  glitchThresholdNs?: number;
  /** Safety limit to prevent infinite loops on oscillating ring circuits */
  maxEvents?: number;
  /** Optional deterministic initial input overrides keyed by nodeId or label */
  inputOverrides?: Record<string, LogicValue>;
}

/**
 * Event-driven discrete-time digital logic simulator.
 *
 * Features:
 * - 4-value IEEE-1164 style logic (0, 1, X, Z)
 * - Inertial propagation delay model per gate (cancels stale pending events on same pin)
 * - Deterministic delta-cycle ordering via binary min-heap + monotonic seq
 * - Automatic clock event generation
 * - Multi-channel waveform capture
 * - Static/dynamic hazard (glitch) detection
 * - Oscillation guard for unstable feedback loops
 */
export class LogicSimulator {
  private circuit: Circuit;
  private nodeMap = new Map<string, CircuitNode>();
  private outgoingWires = new Map<string, Wire[]>();
  private incomingWire = new Map<string, Wire>();
  private pinValues = new Map<string, LogicValue>();
  private nodeStates = new Map<string, { q: LogicValue; prevClk: LogicValue }>();
  private nodeValues = new Map<string, LogicValue>();
  private waveforms = new Map<string, SignalTransition[]>();
  private eventQueue = new MinHeap<SimEvent>((a, b) =>
    a.timeNs !== b.timeNs ? a.timeNs - b.timeNs : a.seq - b.seq,
  );
  /** Tracks latest scheduled event sequence per output pin for inertial cancellation */
  private latestPendingSeq = new Map<string, number>();

  private currentTimeNs = 0;
  private seq = 0;
  private eventsProcessed = 0;
  private oscillationDetected = false;
  private readonly glitchThresholdNs: number;
  private readonly maxEvents: number;

  constructor(circuit: Circuit, options: SimulateOptions = {}) {
    this.circuit = circuit;
    this.glitchThresholdNs = options.glitchThresholdNs ?? 6;
    this.maxEvents = options.maxEvents ?? 20_000;
    this.rebuildTopology();
    this.reset(options.inputOverrides);
  }

  private rebuildTopology(): void {
    this.nodeMap.clear();
    this.outgoingWires.clear();
    this.incomingWire.clear();

    for (const node of this.circuit.nodes) {
      this.nodeMap.set(node.id, node);
    }

    for (const wire of this.circuit.wires) {
      const fromKey = pinKey(wire.fromNodeId, wire.fromPinId);
      const list = this.outgoingWires.get(fromKey) ?? [];
      list.push(wire);
      this.outgoingWires.set(fromKey, list);

      const toKey = pinKey(wire.toNodeId, wire.toPinId);
      this.incomingWire.set(toKey, wire);
    }
  }

  public reset(inputOverrides?: Record<string, LogicValue>): void {
    this.eventQueue.clear();
    this.latestPendingSeq.clear();
    this.pinValues.clear();
    this.nodeStates.clear();
    this.nodeValues.clear();
    this.waveforms.clear();
    this.currentTimeNs = 0;
    this.seq = 0;
    this.eventsProcessed = 0;
    this.oscillationDetected = false;

    for (const node of this.circuit.nodes) {
      const spec = GATE_SPECS[node.type];
      if (node.type === 'INPUT' || node.type === 'CONST') {
        const override =
          inputOverrides?.[node.id] ?? inputOverrides?.[node.label];
        const val: LogicValue = override !== undefined ? override : (node.value ?? 0);
        this.nodeValues.set(node.id, val);
      } else if (node.type === 'CLOCK') {
        const initial: LogicValue = node.value ?? 0;
        this.nodeValues.set(node.id, initial);
      }

      if (spec.isSequential) {
        this.nodeStates.set(node.id, {
          q: node.state?.q ?? 0,
          prevClk: node.state?.prevClk ?? 0,
        });
      }

      // Initialize all pins
      for (const pin of spec.inputs) {
        const k = pinKey(node.id, pin.id);
        this.pinValues.set(k, this.incomingWire.has(k) ? 'X' : 0);
      }
      for (const pin of spec.outputs) {
        const k = pinKey(node.id, pin.id);
        const initVal: LogicValue =
          node.type === 'INPUT' || node.type === 'CONST' || node.type === 'CLOCK'
            ? (this.nodeValues.get(node.id) ?? 0)
            : spec.isSequential
              ? pin.id === 'qn'
                ? this.nodeStates.get(node.id)!.q === 0
                  ? 1
                  : 0
                : this.nodeStates.get(node.id)!.q
              : 'X';
        this.pinValues.set(k, initVal);
        this.recordTransition(k, 0, initVal);
      }
      if (node.type === 'OUTPUT') {
        const k = pinKey(node.id, 'in');
        this.recordTransition(k, 0, 'X');
      }
    }

    // Seed initial propagation from all source nodes and sequential elements
    for (const node of this.circuit.nodes) {
      const spec = GATE_SPECS[node.type];
      if (node.type === 'INPUT' || node.type === 'CONST' || node.type === 'CLOCK') {
        const val = this.nodeValues.get(node.id) ?? 0;
        this.propagateFromOutput(node.id, 'out', val, 0);
        if (node.type === 'CLOCK') {
          const halfPeriod = Math.max(1, node.periodNs ?? 20);
          this.schedule({
            timeNs: halfPeriod,
            nodeId: node.id,
            pinId: 'out',
            value: val === 1 ? 0 : 1,
            isClockToggle: true,
          });
        }
      } else if (spec.isSequential) {
        for (const pin of spec.outputs) {
          const initVal = this.pinValues.get(pinKey(node.id, pin.id)) ?? 0;
          this.propagateFromOutput(node.id, pin.id, initVal, 0);
        }
      }
    }

    // Also evaluate any gate whose inputs are all unconnected or initialized
    for (const node of this.circuit.nodes) {
      const spec = GATE_SPECS[node.type];
      if (
        node.type !== 'INPUT' &&
        node.type !== 'CONST' &&
        node.type !== 'CLOCK' &&
        node.type !== 'OUTPUT' &&
        spec.inputs.length > 0
      ) {
        this.scheduleGateEvaluation(node, 0);
      }
    }

    // Settle t=0 combinational delta cycles without advancing clock past initial settle
    this.runUntil(0);
  }

  public setInputValue(nodeId: string, value: LogicValue): void {
    const node = this.nodeMap.get(nodeId);
    if (!node || (node.type !== 'INPUT' && node.type !== 'CONST')) return;
    const prev = this.nodeValues.get(nodeId);
    if (prev === value) return;

    this.nodeValues.set(nodeId, value);
    this.schedule({
      timeNs: this.currentTimeNs,
      nodeId,
      pinId: 'out',
      value,
    });
  }

  public getTimeNs(): number {
    return this.currentTimeNs;
  }

  /**
   * Run simulation until targetTimeNs (inclusive).
   * Processes all scheduled discrete events in chronological + FIFO order.
   */
  public runUntil(targetTimeNs: number): SimulationSnapshot {
    while (!this.eventQueue.isEmpty()) {
      const next = this.eventQueue.peek()!;
      if (next.timeNs > targetTimeNs) break;

      this.eventQueue.pop();
      this.eventsProcessed += 1;
      if (this.eventsProcessed > this.maxEvents) {
        this.oscillationDetected = true;
        break;
      }

      const key = pinKey(next.nodeId, next.pinId);

      // Inertial delay cancellation: skip stale events for the same output pin
      if (!next.isClockToggle) {
        const latest = this.latestPendingSeq.get(key);
        if (latest !== undefined && next.seq < latest) {
          continue;
        }
      }

      this.currentTimeNs = next.timeNs;
      const node = this.nodeMap.get(next.nodeId);
      if (!node) continue;

      if (next.isClockToggle) {
        const prevClock = this.nodeValues.get(node.id) ?? 0;
        const newVal: LogicValue = prevClock === 1 ? 0 : 1;
        this.nodeValues.set(node.id, newVal);
        this.applyPinChange(node.id, 'out', newVal, next.timeNs);
        const halfPeriod = Math.max(1, node.periodNs ?? 20);
        this.schedule({
          timeNs: next.timeNs + halfPeriod,
          nodeId: node.id,
          pinId: 'out',
          value: newVal === 1 ? 0 : 1,
          isClockToggle: true,
        });
      } else {
        this.applyPinChange(next.nodeId, next.pinId, next.value, next.timeNs);
      }
    }

    if (targetTimeNs > this.currentTimeNs && !this.oscillationDetected) {
      this.currentTimeNs = targetTimeNs;
    }

    return this.getSnapshot();
  }

  /**
   * Advance the simulation by deltaNs nanoseconds.
   */
  public step(deltaNs: number): SimulationSnapshot {
    return this.runUntil(this.currentTimeNs + Math.max(0, deltaNs));
  }

  private schedule(event: Omit<SimEvent, 'seq'>): number {
    const seq = ++this.seq;
    this.eventQueue.push({ ...event, seq });
    if (!event.isClockToggle) {
      this.latestPendingSeq.set(pinKey(event.nodeId, event.pinId), seq);
    }
    return seq;
  }

  private applyPinChange(
    nodeId: string,
    pinId: string,
    value: LogicValue,
    timeNs: number,
  ): void {
    const k = pinKey(nodeId, pinId);
    const prev = this.pinValues.get(k);
    if (prev === value) return;

    this.pinValues.set(k, value);
    this.recordTransition(k, timeNs, value);

    const node = this.nodeMap.get(nodeId);
    if (!node) return;

    const spec = GATE_SPECS[node.type];
    const isOutput = spec.outputs.some((p) => p.id === pinId);
    if (isOutput) {
      this.propagateFromOutput(nodeId, pinId, value, timeNs);
    }
  }

  private propagateFromOutput(
    fromNodeId: string,
    fromPinId: string,
    value: LogicValue,
    timeNs: number,
  ): void {
    const outKey = pinKey(fromNodeId, fromPinId);
    const wires = this.outgoingWires.get(outKey);
    if (!wires) return;

    for (const wire of wires) {
      const targetKey = pinKey(wire.toNodeId, wire.toPinId);
      const prev = this.pinValues.get(targetKey);
      if (prev === value) continue;

      this.pinValues.set(targetKey, value);
      this.recordTransition(targetKey, timeNs, value);

      const targetNode = this.nodeMap.get(wire.toNodeId);
      if (targetNode && targetNode.type !== 'OUTPUT') {
        this.scheduleGateEvaluation(targetNode, timeNs);
      }
    }
  }

  private scheduleGateEvaluation(node: CircuitNode, timeNs: number): void {
    const spec = GATE_SPECS[node.type];
    const inputs: Record<string, LogicValue> = {};
    for (const pin of spec.inputs) {
      inputs[pin.id] = this.pinValues.get(pinKey(node.id, pin.id)) ?? 0;
    }

    const currentState = this.nodeStates.get(node.id);
    const nodeVal = this.nodeValues.get(node.id);
    const result = evaluateGate(node.type, inputs, currentState, nodeVal);

    if (result.nextState) {
      this.nodeStates.set(node.id, result.nextState);
    }

    const delay = Math.max(0, node.delayNs);
    for (const [outPinId, outVal] of Object.entries(result.outputs)) {
      const k = pinKey(node.id, outPinId);
      const current = this.pinValues.get(k);
      if (current !== outVal || delay > 0) {
        this.schedule({
          timeNs: timeNs + delay,
          nodeId: node.id,
          pinId: outPinId,
          value: outVal,
        });
      }
    }
  }

  private recordTransition(key: string, timeNs: number, value: LogicValue): void {
    let history = this.waveforms.get(key);
    if (!history) {
      history = [];
      this.waveforms.set(key, history);
    }
    const last = history[history.length - 1];
    if (last && last.timeNs === timeNs) {
      // Collapse same-timestamp delta settle to final value at that timestamp
      last.value = value;
      if (history.length >= 2 && history[history.length - 2].value === value) {
        history.pop();
      }
      return;
    }
    if (last && last.value === value) return;
    history.push({ timeNs, value });
  }

  private detectGlitches(): GlitchEvent[] {
    const glitches: GlitchEvent[] = [];
    for (const [key, transitions] of this.waveforms.entries()) {
      const [nodeId, pinId] = key.split(':');
      const node = this.nodeMap.get(nodeId);
      if (!node) continue;
      // Only flag glitches on outputs and logic gate outputs (not intentionally fast clocks)
      if (node.type === 'CLOCK' || node.type === 'INPUT' || node.type === 'CONST') {
        continue;
      }

      for (let i = 1; i < transitions.length - 1; i++) {
        const prev = transitions[i - 1];
        const curr = transitions[i];
        const next = transitions[i + 1];
        const duration = next.timeNs - curr.timeNs;
        if (
          prev.value === next.value &&
          prev.value !== 'X' &&
          curr.value !== 'X' &&
          curr.value !== prev.value &&
          duration > 0 &&
          duration <= this.glitchThresholdNs
        ) {
          curr.isGlitch = true;
          glitches.push({
            nodeId,
            pinId,
            label: node.label,
            startTimeNs: curr.timeNs,
            endTimeNs: next.timeNs,
            durationNs: duration,
            fromValue: prev.value,
            pulseValue: curr.value,
          });
        }
      }
    }
    return glitches.sort((a, b) => a.startTimeNs - b.startTimeNs);
  }

  public getSnapshot(): SimulationSnapshot {
    const pinValues: Record<string, LogicValue> = {};
    for (const [k, v] of this.pinValues.entries()) {
      pinValues[k] = v;
    }

    const wireValues: Record<string, LogicValue> = {};
    for (const wire of this.circuit.wires) {
      wireValues[wire.id] =
        this.pinValues.get(pinKey(wire.fromNodeId, wire.fromPinId)) ?? 'X';
    }

    const glitches = this.detectGlitches();
    const waveforms: Record<string, SignalTransition[]> = {};
    for (const [k, list] of this.waveforms.entries()) {
      waveforms[k] = list.map((t) => ({ ...t }));
    }

    return {
      timeNs: this.currentTimeNs,
      pinValues,
      wireValues,
      waveforms,
      glitches,
      oscillationDetected: this.oscillationDetected,
      eventsProcessed: this.eventsProcessed,
    };
  }
}

/**
 * Convenience helper to run a circuit for a fixed duration and return a snapshot.
 */
export function simulateCircuit(
  circuit: Circuit,
  options: SimulateOptions = {},
): SimulationSnapshot {
  const sim = new LogicSimulator(circuit, options);
  return sim.runUntil(options.durationNs ?? 60);
}
