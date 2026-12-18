import { describe, expect, it } from 'vitest';
import {
  exportVCD,
  exportVerilog,
  PRESET_CIRCUITS,
  simulateCircuit,
} from '../src/engine/index.js';

describe('Verilog HDL & IEEE VCD Exporters', () => {
  it('generates valid synthesizable Verilog module for Full Adder', () => {
    const fa = PRESET_CIRCUITS.find((c) => c.id === 'full_adder')!;
    const verilog = exportVerilog(fa);

    expect(verilog).toContain('module full_adder');
    expect(verilog).toContain('input  wire A');
    expect(verilog).toContain('output wire SUM');
    expect(verilog).toContain('^');
    expect(verilog).toContain('endmodule');
  });

  it('generates IEEE VCD dump with headers and value transitions', () => {
    const hazard = PRESET_CIRCUITS.find((c) => c.id === 'static_hazard_demo')!;
    const snap = simulateCircuit(hazard, { durationNs: 60 });
    const vcd = exportVCD(hazard, snap);

    expect(vcd).toContain('$timescale 1ns $end');
    expect(vcd).toContain('$var wire 1');
    expect(vcd).toContain('$enddefinitions $end');
    expect(vcd).toContain('#0');
  });
});
