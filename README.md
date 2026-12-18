# GateCraft

**Interactive Digital Logic Simulator, Quine–McCluskey Boolean Minimizer, Karnaugh Map Studio, Static Timing Analyzer & Waveform Viewer.**

[![CI](https://github.com/birthdates/gatecraft/actions/workflows/ci.yml/badge.svg)](https://github.com/birthdates/gatecraft/actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Zero Engine Deps](https://img.shields.io/badge/Engine%20Deps-0-10b981.svg)](#architecture)

GateCraft is a self-contained hardware engineering & digital logic workbench with **zero runtime dependencies in its core engine**. It runs both as a precision dark-mode **interactive web studio** and as a **headless CLI** for scripting, CI timing checks, Boolean minimization, and HDL export.

---

## Visual Previews

> All previews below are generated directly from the live `gatecraft` simulation, timing, and minimization engine.

### 1. Interactive Schematic & Static Timing Analysis (Critical Path)
Live signal propagation (`1` emerald, `0` slate, `X` amber) with real-time Static Timing Analysis highlighting the exact critical path (`XOR1 → AND2 → OR1`, `14 ns`, `71.43 MHz`).

![1-Bit Full Adder Schematic with Critical Path](docs/screenshots/full-adder-schematic.svg)

### 2. Multi-Channel Logic Analyzer & Glitch / Hazard Detection
Real event-driven simulation of the built-in **Static-1 Hazard / Glitch Demo** showing inverter skew creating a **4 ns transient glitch** at `t = 28 ns`.

![Static-1 Hazard Waveform Capture](docs/screenshots/hazard-waveform.svg)

### 3. Boolean Studio — Quine–McCluskey & Karnaugh Map Synthesizer
Parse arbitrary Boolean expressions, inspect Gray-code Karnaugh Maps and essential/Petrick prime implicants, and synthesize the minimal Sum-of-Products directly into live gates on the canvas.

![Quine-McCluskey Minimizer and Karnaugh Map](docs/screenshots/kmap-minimizer.svg)

---

## Key Features

- **4-Value Event-Driven Logic Simulator (`0`, `1`, `X`, `Z`)**
  - Binary min-heap priority queue with deterministic FIFO delta-cycle ordering
  - Per-gate inertial propagation delays (cancels stale pending transitions)
  - Automatic clock generator scheduling & sequential element support (`DFF`, `SRLATCH`)
  - Built-in **hazard / glitch detector** flagging narrow transient pulses on waveforms
  - Safety **oscillation guard** preventing infinite loops on unstable combinational rings
- **Boolean Algebra Engine & Quine–McCluskey Minimizer**
  - Hand-written lexer, recursive-descent parser, and AST evaluator (`!`, `~`, `&`, `|`, `^`, `+`, `*`, `'`, `NOT`, `AND`, `OR`, `XOR`)
  - Iterative **Quine–McCluskey** prime implicant reduction + **Petrick's Method** exact cover selection (with don't-care support)
  - Gray-code **Karnaugh Map** visualization (2–4 variables)
  - One-click **Synthesize to Canvas** generating a balanced AND/OR gate-level netlist
- **Static Timing Analysis (STA)**
  - 3-color DFS combinational cycle detection (sequential elements act as stage boundaries)
  - Kahn topological sort with forward arrival-time and backward required-time passes
  - Exact node slack (`RAT - AAT`), critical path extraction, and estimated max safe frequency (MHz)
- **Built-In Preset Circuit Library**
  - 1-Bit Full Adder
  - Static-1 Hazard / Glitch Demo
  - 4:1 Multiplexer Tree
  - 2-Bit Synchronous Toggle Counter
  - 3-Input Majority Voter (TMR)
  - Active-High SR Latch
- **Real-World Interop & Export**
  - **Verilog HDL (`.v`)** synthesizable module export with propagation delays
  - **IEEE 1364 VCD (`.vcd`)** waveform dump compatible with GTKWave / Surfer
  - **JSON Netlist** & **Truth Table CSV** export
- **Interactive Precision Web Studio**
  - Vector SVG schematic with pan/zoom, Fit-to-View, grid snapping, and undo/redo history
  - Click-to-toggle inputs, click-to-wire pin connections, click-to-disconnect wires
  - Live inspector panel with per-gate delay editing, STA metrics, and hazard log

---

## Architecture

GateCraft strictly separates its **pure TypeScript core engine** (zero DOM dependencies) from both the **React web studio** and the **Node.js CLI**.

```text
gatecraft/
├── src/
│   ├── engine/               # Pure TypeScript simulation & synthesis core (0 deps)
│   │   ├── types.ts          # Core domain types (LogicValue, Circuit, TimingReport, etc.)
│   │   ├── gates.ts          # 4-value IEEE-1164 style truth functions & pin geometry
│   │   ├── minHeap.ts        # Generic O(log n) binary min-heap for event scheduling
│   │   ├── simulator.ts      # Event-driven simulator, inertial delay & glitch detector
│   │   ├── booleanParser.ts  # Lexer, recursive-descent parser & AST evaluator
│   │   ├── minimizer.ts      # Quine–McCluskey + Petrick's Method & K-Map generator
│   │   ├── synthesizer.ts    # Minimal SOP -> placed gate-level schematic netlist
│   │   ├── timing.ts         # Static Timing Analysis (cycle detect, slack, critical path)
│   │   ├── truthTable.ts     # Exhaustive truth table generator & CSV exporter
│   │   ├── verilog.ts        # Synthesizable Verilog HDL & IEEE VCD exporters
│   │   └── presets.ts        # 6 curated real-world preset circuits
│   ├── cli/
│   │   └── gatecraft.ts      # Headless CLI (simulate, minimize, sta, verilog, vcd)
│   ├── components/           # Precision dark-mode React UI
│   │   ├── TopBar.tsx
│   │   ├── ToolPalette.tsx
│   │   ├── SchematicCanvas.tsx
│   │   ├── InspectorPanel.tsx
│   │   ├── WaveformDrawer.tsx
│   │   ├── BooleanStudioModal.tsx
│   │   └── ExportModal.tsx
│   ├── App.tsx
│   └── index.css
├── tests/                    # Comprehensive Vitest unit & equivalence test suite
├── docs/
│   ├── architecture.md
│   └── screenshots/
└── .github/workflows/ci.yml  # Typecheck, test, build & CLI smoke CI
```

See [docs/architecture.md](docs/architecture.md) for a deep dive into the simulation algorithms, timing DAG, and synthesis pipeline.

---

## Quick Start

```bash
git clone https://github.com/birthdates/gatecraft.git
cd gatecraft
npm install

# Start interactive web studio
npm run dev
```

Open the local URL printed by Vite (defaults to `http://localhost:5173`).

### Build & Test

```bash
npm run typecheck   # Strict TypeScript check
npm test            # Run all 22 Vitest unit & formal equivalence tests
npm run build       # Build production web bundle + headless CLI
```

---

## Headless CLI Examples

After running `npm run build`, invoke the CLI via `node dist-cli/cli/gatecraft.js <command>` (or `npm run cli -- <command>`):

```text
$ gatecraft list
Built-in GateCraft Presets:

  full_adder             1-Bit Full Adder (10 nodes, 12 wires)
  static_hazard_demo     Static-1 Hazard / Glitch Demo (8 nodes, 8 wires)
  mux_4to1               4:1 Multiplexer Tree (10 nodes, 10 wires)
  binary_counter_2bit    2-Bit Synchronous Toggle Counter (5 nodes, 6 wires)
  majority_voter         3-Input Majority Voter (9 nodes, 11 wires)
  sr_latch_demo          Active-High SR Latch (5 nodes, 4 wires)

$ gatecraft sta full_adder
Static Timing Analysis: 1-Bit Full Adder
Combinational Cycle: NO
Critical Path Delay: 14 ns
Max Safe Frequency:  71.43 MHz
Critical Path:       XOR1 -> AND2 -> OR1

$ gatecraft simulate static_hazard_demo --duration 60
Circuit: Static-1 Hazard / Glitch Demo
Simulated: 0 -> 60 ns (24 discrete events)

Outputs:
  F          = 1

Glitches / Hazards Detected (2):
  [WARN] OR_F: 1->0->1 (4ns at t=28ns)
  [WARN] F: 1->0->1 (4ns at t=28ns)

$ gatecraft minimize "(!A & B & C) | (A & !B & C) | (A & B & !C) | (A & B & C)"
Variables:   A, B, C
Minterms:    3, 5, 6, 7
Canonical:   !A & B & C | A & !B & C | A & B & !C | A & B & C
Minimal SOP: B & C | A & C | A & B
Reduction:   12 -> 6 literals (50% saved)

Prime Implicants:
  -11       B & C               [essential]
  1-1       A & C               [essential]
  11-       A & B               [essential]
```

Other CLI commands:
- `gatecraft truth-table full_adder` — emit settled truth table in CSV format
- `gatecraft verilog full_adder` — export synthesizable Verilog HDL
- `gatecraft vcd static_hazard_demo --duration 60` — export IEEE VCD waveform dump

---

## License

GateCraft is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for the full license text.
