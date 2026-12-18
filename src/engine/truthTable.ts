import { pinKey } from './gates.js';
import { LogicSimulator } from './simulator.js';
import type { Circuit, LogicValue, TruthTable, TruthTableRow } from './types.js';

/**
 * Exhaustively generate the settled combinational truth table of a circuit.
 * Supports up to 6 INPUT nodes cleanly (64 rows).
 */
export function generateTruthTable(circuit: Circuit, maxInputs = 6): TruthTable {
  const inputNodes = circuit.nodes
    .filter((n) => n.type === 'INPUT')
    .sort((a, b) => a.label.localeCompare(b.label));
  const outputNodes = circuit.nodes
    .filter((n) => n.type === 'OUTPUT')
    .sort((a, b) => a.label.localeCompare(b.label));

  if (inputNodes.length > maxInputs) {
    throw new Error(
      `Truth table generation supports up to ${maxInputs} inputs (circuit has ${inputNodes.length}).`,
    );
  }

  const totalRows = 1 << inputNodes.length;
  const rows: TruthTableRow[] = [];

  for (let mask = 0; mask < totalRows; mask++) {
    const inputs: (0 | 1)[] = [];
    const overrides: Record<string, LogicValue> = {};

    for (let b = 0; b < inputNodes.length; b++) {
      const bit: 0 | 1 = ((mask >> (inputNodes.length - 1 - b)) & 1) === 1 ? 1 : 0;
      inputs.push(bit);
      overrides[inputNodes[b].id] = bit;
    }

    const sim = new LogicSimulator(circuit, {
      inputOverrides: overrides,
      maxEvents: 5000,
    });
    // Settle well past longest combinational path
    const settleTime = Math.max(80, circuit.nodes.length * 12);
    const snap = sim.runUntil(settleTime);

    const outputs: Record<string, LogicValue> = {};
    for (const outNode of outputNodes) {
      outputs[outNode.id] = snap.pinValues[pinKey(outNode.id, 'in')] ?? 'X';
    }

    rows.push({ inputs, outputs });
  }

  return {
    inputIds: inputNodes.map((n) => n.id),
    inputLabels: inputNodes.map((n) => n.label),
    outputIds: outputNodes.map((n) => n.id),
    outputLabels: outputNodes.map((n) => n.label),
    rows,
  };
}

export function extractMintermsFromTable(table: TruthTable, outputIndex = 0): number[] {
  const outId = table.outputIds[outputIndex];
  if (!outId) return [];
  const minterms: number[] = [];
  table.rows.forEach((row, idx) => {
    if (row.outputs[outId] === 1) minterms.push(idx);
  });
  return minterms;
}

export function formatTruthTableCsv(table: TruthTable): string {
  const header = [...table.inputLabels, ...table.outputLabels].join(',');
  const lines = table.rows.map((row) => [
    ...row.inputs,
    ...table.outputIds.map((id) => String(row.outputs[id] ?? 'X')),
  ].join(','));
  return [header, ...lines].join('\n');
}
