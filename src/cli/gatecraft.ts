#!/usr/bin/env node
/**
 * GateCraft Headless CLI
 * Usage:
 *   gatecraft list
 *   gatecraft simulate <preset-or-json> [--duration 60]
 *   gatecraft minimize "<boolean-expression>"
 *   gatecraft sta <preset-or-json>
 *   gatecraft truth-table <preset-or-json>
 *   gatecraft verilog <preset-or-json>
 *   gatecraft vcd <preset-or-json> [--duration 60]
 */
import { readFileSync } from 'node:fs';
import {
  analyzeTiming,
  exportVCD,
  exportVerilog,
  formatTruthTableCsv,
  generateTruthTable,
  minimizeExpression,
  pinKey,
  PRESET_CIRCUITS,
  simulateCircuit,
  type Circuit,
} from '../engine/index.js';

function loadCircuit(target: string): Circuit {
  const preset = PRESET_CIRCUITS.find((p) => p.id === target);
  if (preset) return preset;
  const raw = readFileSync(target, 'utf8');
  return JSON.parse(raw) as Circuit;
}

function getFlag(args: string[], flag: string, fallback: number): number {
  const idx = args.indexOf(flag);
  if (idx >= 0 && args[idx + 1]) {
    const n = Number(args[idx + 1]);
    if (!Number.isNaN(n)) return n;
  }
  return fallback;
}

function printUsage(): void {
  console.log(`GateCraft CLI v1.0.0 — Digital Logic Simulator, Minimizer & Timing Analyzer

Commands:
  list                                   List built-in preset circuits
  simulate <preset|file.json> [--duration N]
                                         Run event-driven simulation & report outputs/glitches
  minimize "<expression>"                Minimize Boolean expression via Quine–McCluskey + Petrick
  sta <preset|file.json>                 Run Static Timing Analysis & print critical path
  truth-table <preset|file.json>         Print settled combinational truth table (CSV)
  verilog <preset|file.json>             Export synthesizable Verilog HDL
  vcd <preset|file.json> [--duration N]  Export IEEE VCD waveform dump
`);
}

function main(): void {
  const [, , cmd, arg, ...rest] = process.argv;

  if (!cmd || cmd === '--help' || cmd === '-h') {
    printUsage();
    return;
  }

  switch (cmd) {
    case 'list': {
      console.log('Built-in GateCraft Presets:\n');
      for (const p of PRESET_CIRCUITS) {
        console.log(`  ${p.id.padEnd(22)} ${p.name} (${p.nodes.length} nodes, ${p.wires.length} wires)`);
      }
      return;
    }

    case 'simulate': {
      if (!arg) throw new Error('Missing preset id or JSON file path.');
      const circuit = loadCircuit(arg);
      const durationNs = getFlag(rest, '--duration', 60);
      const snap = simulateCircuit(circuit, { durationNs });

      console.log(`Circuit: ${circuit.name}`);
      console.log(`Simulated: 0 -> ${snap.timeNs} ns (${snap.eventsProcessed} discrete events)`);
      if (snap.oscillationDetected) {
        console.log('Warning: Oscillation guard triggered.');
      }
      console.log('\nOutputs:');
      for (const node of circuit.nodes.filter((n) => n.type === 'OUTPUT')) {
        console.log(`  ${node.label.padEnd(10)} = ${snap.pinValues[pinKey(node.id, 'in')] ?? 'X'}`);
      }
      if (snap.glitches.length > 0) {
        console.log(`\nGlitches / Hazards Detected (${snap.glitches.length}):`);
        for (const g of snap.glitches) {
          console.log(
            `  [WARN] ${g.label}: ${g.fromValue}->${g.pulseValue}->${g.fromValue} (${g.durationNs}ns at t=${g.startTimeNs}ns)`,
          );
        }
      } else {
        console.log('\nGlitches: none detected');
      }
      return;
    }

    case 'minimize': {
      if (!arg) throw new Error('Missing Boolean expression.');
      const res = minimizeExpression(arg);
      console.log(`Variables:   ${res.variables.join(', ')}`);
      console.log(`Minterms:    ${res.minterms.join(', ')}`);
      console.log(`Canonical:   ${res.canonicalSop}`);
      console.log(`Minimal SOP: ${res.minimalSop}`);
      console.log(
        `Reduction:   ${res.originalLiteralCount} -> ${res.minimalLiteralCount} literals (${res.reductionPercent}% saved)`,
      );
      if (res.primeImplicants.length > 0) {
        console.log('\nPrime Implicants:');
        for (const pi of res.primeImplicants) {
          const tag = pi.isEssential
            ? 'essential'
            : res.selectedImplicants.some((s) => s.pattern === pi.pattern)
              ? 'selected (Petrick)'
              : 'redundant';
          console.log(`  ${pi.pattern.padEnd(8)}  ${pi.expression.padEnd(18)}  [${tag}]`);
        }
      }
      return;
    }

    case 'sta': {
      if (!arg) throw new Error('Missing preset id or JSON file path.');
      const circuit = loadCircuit(arg);
      const report = analyzeTiming(circuit);
      console.log(`Static Timing Analysis: ${circuit.name}`);
      console.log(`Combinational Cycle: ${report.hasCombinationalCycle ? 'YES' : 'NO'}`);
      console.log(`Critical Path Delay: ${report.maxDelayNs} ns`);
      console.log(
        `Max Safe Frequency:  ${report.maxFrequencyMHz !== null ? `${report.maxFrequencyMHz} MHz` : 'N/A'}`,
      );
      console.log(`Critical Path:       ${report.criticalPathLabels.join(' -> ')}`);
      return;
    }

    case 'truth-table': {
      if (!arg) throw new Error('Missing preset id or JSON file path.');
      const circuit = loadCircuit(arg);
      const table = generateTruthTable(circuit);
      console.log(formatTruthTableCsv(table));
      return;
    }

    case 'verilog': {
      if (!arg) throw new Error('Missing preset id or JSON file path.');
      const circuit = loadCircuit(arg);
      console.log(exportVerilog(circuit));
      return;
    }

    case 'vcd': {
      if (!arg) throw new Error('Missing preset id or JSON file path.');
      const circuit = loadCircuit(arg);
      const durationNs = getFlag(rest, '--duration', 60);
      const snap = simulateCircuit(circuit, { durationNs });
      console.log(exportVCD(circuit, snap));
      return;
    }

    default:
      throw new Error(`Unknown command: ${cmd}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
