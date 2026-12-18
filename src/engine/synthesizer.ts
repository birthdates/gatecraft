import { GATE_SPECS } from './gates.js';
import { minimizeExpression, minimizeMinterms } from './minimizer.js';
import type { Circuit, CircuitNode, MinimizationResult, Wire } from './types.js';

/**
 * Synthesize a minimized Sum-of-Products (SOP) Boolean function directly
 * into a cleanly laid out, ready-to-simulate gate-level Circuit netlist.
 */
export function synthesizeFromMinimization(
  result: MinimizationResult,
  outputName = 'F',
): { circuit: Circuit; minimization: MinimizationResult } {
  const nodes: CircuitNode[] = [];
  const wires: Wire[] = [];
  let wireSeq = 1;
  let gateSeq = 1;

  const addWire = (fromNodeId: string, fromPinId: string, toNodeId: string, toPinId: string) => {
    wires.push({
      id: `w${wireSeq++}`,
      fromNodeId,
      fromPinId,
      toNodeId,
      toPinId,
    });
  };

  const colInputX = 70;
  const colNotX = 220;
  const colAndX = 410;
  const rowGap = 76;

  // 1. Input nodes
  const inputMap = new Map<string, string>();
  const notMap = new Map<string, string>();
  const neededNegations = new Set<string>();

  for (const pi of result.selectedImplicants) {
    for (let i = 0; i < pi.pattern.length; i++) {
      if (pi.pattern[i] === '0') neededNegations.add(result.variables[i]);
    }
  }

  result.variables.forEach((varName, idx) => {
    const id = `in_${idx}`;
    inputMap.set(varName, id);
    nodes.push({
      id,
      type: 'INPUT',
      label: varName,
      x: colInputX,
      y: 70 + idx * rowGap,
      delayNs: 0,
      value: 0,
    });
  });

  // 2. Shared inverter bank for complemented literals
  let notIdx = 0;
  for (const varName of result.variables) {
    if (!neededNegations.has(varName)) continue;
    const id = `not_${gateSeq++}`;
    notMap.set(varName, id);
    nodes.push({
      id,
      type: 'NOT',
      label: `!${varName}`,
      x: colNotX,
      y: 68 + notIdx * rowGap,
      delayNs: GATE_SPECS.NOT.defaultDelayNs,
    });
    addWire(inputMap.get(varName)!, 'out', id, 'a');
    notIdx++;
  }

  // Handle constant functions cleanly
  if (result.isConstantZero || result.isConstantOne) {
    const cId = 'const_0';
    nodes.push({
      id: cId,
      type: 'CONST',
      label: result.isConstantOne ? '1' : '0',
      x: colAndX,
      y: 120,
      delayNs: 0,
      value: result.isConstantOne ? 1 : 0,
    });
    const outId = 'out_f';
    nodes.push({
      id: outId,
      type: 'OUTPUT',
      label: outputName,
      x: colAndX + 180,
      y: 120,
      delayNs: 0,
      probe: true,
    });
    addWire(cId, 'out', outId, 'in');
    return {
      circuit: {
        id: `synth_${outputName.toLowerCase()}`,
        name: `Synthesized ${outputName} = ${result.minimalSop}`,
        description: `Constant function synthesized from Quine–McCluskey minimization.`,
        nodes,
        wires,
      },
      minimization: result,
    };
  }

  // 3. Build balanced binary AND tree for each prime implicant product term
  const termOutputNodeIds: string[] = [];
  let termY = 66;

  for (const pi of result.selectedImplicants) {
    const literalSources: { nodeId: string; pinId: string }[] = [];
    for (let i = 0; i < pi.pattern.length; i++) {
      const bit = pi.pattern[i];
      if (bit === '-') continue;
      const v = result.variables[i];
      literalSources.push({
        nodeId: bit === '1' ? inputMap.get(v)! : notMap.get(v)!,
        pinId: 'out',
      });
    }

    if (literalSources.length === 0) {
      const cId = `const_${gateSeq++}`;
      nodes.push({
        id: cId,
        type: 'CONST',
        label: '1',
        x: colAndX,
        y: termY,
        delayNs: 0,
        value: 1,
      });
      termOutputNodeIds.push(cId);
      termY += rowGap;
      continue;
    }

    if (literalSources.length === 1) {
      termOutputNodeIds.push(literalSources[0].nodeId);
      continue;
    }

    let stage = literalSources;
    let level = 0;
    while (stage.length > 1) {
      const nextStage: { nodeId: string; pinId: string }[] = [];
      for (let i = 0; i < stage.length; i += 2) {
        if (i + 1 >= stage.length) {
          nextStage.push(stage[i]);
        } else {
          const id = `and_${gateSeq++}`;
          nodes.push({
            id,
            type: 'AND',
            label: `AND${gateSeq - 1}`,
            x: colAndX + level * 145,
            y: termY + Math.floor(i / 2) * 66,
            delayNs: GATE_SPECS.AND.defaultDelayNs,
          });
          addWire(stage[i].nodeId, stage[i].pinId, id, 'a');
          addWire(stage[i + 1].nodeId, stage[i + 1].pinId, id, 'b');
          nextStage.push({ nodeId: id, pinId: 'out' });
        }
      }
      stage = nextStage;
      level++;
    }

    termOutputNodeIds.push(stage[0].nodeId);
    termY += rowGap + Math.max(0, Math.floor((literalSources.length - 2) / 2)) * 44;
  }

  // 4. Build balanced binary OR tree across all product terms
  const maxAndX = nodes.reduce((m, n) => Math.max(m, n.x), colAndX);
  let orStage = termOutputNodeIds.map((id) => ({ nodeId: id, pinId: 'out' }));
  let orLevel = 0;

  while (orStage.length > 1) {
    const nextStage: { nodeId: string; pinId: string }[] = [];
    for (let i = 0; i < orStage.length; i += 2) {
      if (i + 1 >= orStage.length) {
        nextStage.push(orStage[i]);
      } else {
        const id = `or_${gateSeq++}`;
        const yPos = 90 + Math.floor(i / 2) * 86 + orLevel * 28;
        nodes.push({
          id,
          type: 'OR',
          label: `OR${gateSeq - 1}`,
          x: maxAndX + 165 + orLevel * 145,
          y: yPos,
          delayNs: GATE_SPECS.OR.defaultDelayNs,
        });
        addWire(orStage[i].nodeId, orStage[i].pinId, id, 'a');
        addWire(orStage[i + 1].nodeId, orStage[i + 1].pinId, id, 'b');
        nextStage.push({ nodeId: id, pinId: 'out' });
      }
    }
    orStage = nextStage;
    orLevel++;
  }

  // 5. Final Output probe
  const finalNode = nodes.find((n) => n.id === orStage[0].nodeId);
  const outX = Math.max(maxAndX + 180, (finalNode?.x ?? colAndX) + 170);
  const outY = finalNode?.y ?? 140;
  const outId = 'out_f';
  nodes.push({
    id: outId,
    type: 'OUTPUT',
    label: outputName,
    x: outX,
    y: outY,
    delayNs: 0,
    probe: true,
  });
  addWire(orStage[0].nodeId, 'out', outId, 'in');

  return {
    circuit: {
      id: `synth_${Date.now()}`,
      name: `Synthesized ${outputName} = ${result.minimalSop}`,
      description: `Auto-synthesized minimal SOP netlist (${result.reductionPercent}% literal reduction).`,
      nodes,
      wires,
    },
    minimization: result,
  };
}

export function synthesizeFromExpression(expression: string, outputName = 'F') {
  const minimization = minimizeExpression(expression);
  return synthesizeFromMinimization(minimization, outputName);
}

export function synthesizeFromMinterms(
  variables: string[],
  minterms: number[],
  dontCares: number[] = [],
  outputName = 'F',
) {
  const minimization = minimizeMinterms(variables, minterms, dontCares);
  return synthesizeFromMinimization(minimization, outputName);
}
