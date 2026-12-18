import { GATE_SPECS } from './gates.js';
import type { Circuit, CircuitNode, TimingNodeReport, TimingReport, Wire } from './types.js';

/**
 * Static Timing Analysis (STA) for combinational paths in a circuit.
 *
 * - Sequential elements (DFF, SRLATCH) act as timing stage boundaries
 *   so clocked feedback loops do not falsely trigger combinational cycles.
 * - Detects combinational feedback loops using 3-color DFS.
 * - Computes longest arrival time (AAT), required arrival time (RAT),
 *   and slack (RAT - AAT) for every node.
 * - Extracts the exact critical path (slack == 0) of nodes & wires.
 */
export function analyzeTiming(circuit: Circuit): TimingReport {
  const nodeMap = new Map<string, CircuitNode>();
  const adj = new Map<string, Wire[]>();
  const revAdj = new Map<string, Wire[]>();

  for (const node of circuit.nodes) {
    nodeMap.set(node.id, node);
    adj.set(node.id, []);
    revAdj.set(node.id, []);
  }

  // Only traverse combinational edges (do not propagate through sequential element outputs into inputs)
  for (const wire of circuit.wires) {
    const fromNode = nodeMap.get(wire.fromNodeId);
    const toNode = nodeMap.get(wire.toNodeId);
    if (!fromNode || !toNode) continue;

    // Sequential elements break combinational paths at their D/CLK -> Q boundary
    adj.get(wire.fromNodeId)!.push(wire);
    revAdj.get(wire.toNodeId)!.push(wire);
  }

  // 3-color DFS cycle detection treating sequential elements as path breakers
  const color = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done
  const cycleSet = new Set<string>();
  const stack: string[] = [];

  function dfs(nodeId: string): void {
    const node = nodeMap.get(nodeId);
    if (!node) return;
    if (GATE_SPECS[node.type].isSequential) {
      color.set(nodeId, 2);
      return;
    }

    color.set(nodeId, 1);
    stack.push(nodeId);

    for (const wire of adj.get(nodeId) ?? []) {
      const nextId = wire.toNodeId;
      const nextNode = nodeMap.get(nextId);
      if (!nextNode || GATE_SPECS[nextNode.type].isSequential) continue;

      const c = color.get(nextId) ?? 0;
      if (c === 1) {
        const idx = stack.indexOf(nextId);
        for (let i = idx; i < stack.length; i++) cycleSet.add(stack[i]);
      } else if (c === 0) {
        dfs(nextId);
      }
    }

    stack.pop();
    color.set(nodeId, 2);
  }

  for (const node of circuit.nodes) {
    if ((color.get(node.id) ?? 0) === 0) dfs(node.id);
  }

  if (cycleSet.size > 0) {
    const nodes: Record<string, TimingNodeReport> = {};
    for (const node of circuit.nodes) {
      nodes[node.id] = {
        nodeId: node.id,
        label: node.label,
        type: node.type,
        arrivalNs: 0,
        requiredNs: 0,
        slackNs: 0,
        isCritical: cycleSet.has(node.id),
      };
    }
    return {
      maxDelayNs: 0,
      criticalPathNodeIds: Array.from(cycleSet),
      criticalPathWireIds: [],
      criticalPathLabels: Array.from(cycleSet).map((id) => nodeMap.get(id)?.label ?? id),
      nodes,
      hasCombinationalCycle: true,
      cycleNodeIds: Array.from(cycleSet),
      maxFrequencyMHz: null,
    };
  }

  // Topological sort (Kahn's algorithm) ignoring edges leaving sequential elements as comb predecessors
  const inDegree = new Map<string, number>();
  for (const node of circuit.nodes) inDegree.set(node.id, 0);

  for (const wire of circuit.wires) {
    const fromNode = nodeMap.get(wire.fromNodeId);
    const toNode = nodeMap.get(wire.toNodeId);
    if (!fromNode || !toNode) continue;
    if (GATE_SPECS[fromNode.type].isSequential) continue;
    if (GATE_SPECS[toNode.type].isSequential) continue;
    inDegree.set(wire.toNodeId, (inDegree.get(wire.toNodeId) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const node of circuit.nodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) queue.push(node.id);
  }

  const topo: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    topo.push(u);
    const uNode = nodeMap.get(u)!;
    if (GATE_SPECS[uNode.type].isSequential) continue;
    for (const wire of adj.get(u) ?? []) {
      const vNode = nodeMap.get(wire.toNodeId);
      if (!vNode || GATE_SPECS[vNode.type].isSequential) continue;
      const deg = (inDegree.get(wire.toNodeId) ?? 0) - 1;
      inDegree.set(wire.toNodeId, deg);
      if (deg === 0) queue.push(wire.toNodeId);
    }
  }

  // Forward pass: Arrival times
  const arrival = new Map<string, number>();
  const predWire = new Map<string, Wire | null>();
  for (const node of circuit.nodes) {
    arrival.set(node.id, Math.max(0, node.delayNs));
    predWire.set(node.id, null);
  }

  for (const u of topo) {
    const uNode = nodeMap.get(u)!;
    if (GATE_SPECS[uNode.type].isSequential) continue;
    const uArr = arrival.get(u) ?? 0;

    for (const wire of adj.get(u) ?? []) {
      const vNode = nodeMap.get(wire.toNodeId);
      if (!vNode) continue;
      const candidate = uArr + Math.max(0, vNode.delayNs);
      if (candidate > (arrival.get(vNode.id) ?? 0)) {
        arrival.set(vNode.id, candidate);
        predWire.set(vNode.id, wire);
      }
    }
  }

  let maxDelayNs = 0;
  let sinkNodeId: string | null = null;
  for (const node of circuit.nodes) {
    const a = arrival.get(node.id) ?? 0;
    if (a > maxDelayNs || (a === maxDelayNs && node.type === 'OUTPUT' && sinkNodeId === null)) {
      maxDelayNs = a;
      sinkNodeId = node.id;
    }
  }

  // Backward pass: Required times
  const required = new Map<string, number>();
  for (const node of circuit.nodes) required.set(node.id, maxDelayNs);

  for (let i = topo.length - 1; i >= 0; i--) {
    const u = topo[i];
    const uNode = nodeMap.get(u)!;
    if (GATE_SPECS[uNode.type].isSequential) continue;

    let minReq = maxDelayNs;
    let hasSuccessor = false;
    for (const wire of adj.get(u) ?? []) {
      const vNode = nodeMap.get(wire.toNodeId);
      if (!vNode) continue;
      hasSuccessor = true;
      const vReq = required.get(vNode.id) ?? maxDelayNs;
      const candidate = vReq - Math.max(0, vNode.delayNs);
      if (candidate < minReq) minReq = candidate;
    }
    if (hasSuccessor) {
      required.set(u, minReq);
    }
  }

  // Trace back exact critical path from sinkNodeId
  const criticalPathNodeIds: string[] = [];
  const criticalPathWireIds: string[] = [];
  let cursor = sinkNodeId;
  const guard = new Set<string>();

  while (cursor && !guard.has(cursor)) {
    guard.add(cursor);
    criticalPathNodeIds.unshift(cursor);
    const pw = predWire.get(cursor);
    if (!pw) break;
    criticalPathWireIds.unshift(pw.id);
    cursor = pw.fromNodeId;
  }

  const critNodeSet = new Set(criticalPathNodeIds);
  const nodes: Record<string, TimingNodeReport> = {};
  for (const node of circuit.nodes) {
    const a = arrival.get(node.id) ?? 0;
    const r = required.get(node.id) ?? maxDelayNs;
    nodes[node.id] = {
      nodeId: node.id,
      label: node.label,
      type: node.type,
      arrivalNs: a,
      requiredNs: r,
      slackNs: Math.max(0, Number((r - a).toFixed(3))),
      isCritical: critNodeSet.has(node.id),
    };
  }

  const maxFrequencyMHz =
    maxDelayNs > 0 ? Number((1000 / maxDelayNs).toFixed(2)) : null;

  return {
    maxDelayNs,
    criticalPathNodeIds,
    criticalPathWireIds,
    criticalPathLabels: criticalPathNodeIds.map((id) => nodeMap.get(id)?.label ?? id),
    nodes,
    hasCombinationalCycle: false,
    cycleNodeIds: [],
    maxFrequencyMHz,
  };
}
