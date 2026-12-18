# GateCraft Architecture

GateCraft is designed as a layered, dependency-free digital logic engine (`src/engine/`) consumed by two thin presentation layers: the interactive browser studio (`src/components/`, `src/App.tsx`) and the headless Node.js CLI (`src/cli/gatecraft.ts`).

## 1. 4-Value Logic Algebra (`src/engine/gates.ts`)

Signals use IEEE-1164 style 4-value logic: `0`, `1`, `X` (unknown / indeterminate), and `Z` (high-impedance).

Controlling values propagate accurately even in the presence of unknown inputs:
- `AND(0, X) = 0` and `AND(X, 0) = 0`
- `OR(1, X) = 1` and `OR(X, 1) = 1`
- `MUX2(1, 1, X) = 1`
- `SRLATCH(1, 1) -> Q = X, QN = X`

Every gate type declares its physical pin geometry (`offsetRatio`, `side`) and realistic default propagation delay in nanoseconds so schematic rendering, netlist synthesis, and timing analysis all share a single source of truth.

## 2. Discrete-Event Simulator (`src/engine/simulator.ts`)

The simulator uses a generic binary min-heap (`src/engine/minHeap.ts`) keyed by `(timeNs, seq)`:

1. **Deterministic Ordering**: Simultaneous events execute in strict FIFO order using a monotonically increasing `seq` counter.
2. **Inertial Delay Cancellation**: When a new transition is scheduled on an output pin before an older event fires, `latestPendingSeq` marks the stale event skipped, modeling real inertial gate capacitance.
3. **Sequential Initialization**: At `t = 0`, source nodes (`INPUT`, `CONST`, `CLOCK`) and sequential elements (`DFF`, `SRLATCH`) propagate initial values into fanout nets before delta-cycle settling.
4. **Glitch / Hazard Detection**: After simulation, non-source waveform channels are scanned for narrow `A → B → A` pulses where `duration <= glitchThresholdNs` (default `6 ns`), annotating both the waveform trace and structured `GlitchEvent` log.
5. **Oscillation Guard**: A configurable `maxEvents` budget cleanly terminates unstable feedback loops (such as enable-gated ring oscillators) without hanging the UI or CLI.

## 3. Boolean Parser & Quine–McCluskey Minimizer

- **`booleanParser.ts`**: Single-pass lexer and recursive-descent parser enforcing strict operator precedence: `OR < XOR < AND < NOT (prefix) < POSTFIX '`.
- **`minimizer.ts`**:
  1. Converts parsed AST or minterm list (+ optional don't-cares) into binary cubes grouped by population count (`onesCount`).
  2. Iteratively merges adjacent Hamming-distance-1 cubes to discover all prime implicants, preserving each reduction round.
  3. Extracts **essential prime implicants** covering unique minterms.
  4. Solves any remaining cyclic cover via **Petrick's Method** (exact product-of-sums expansion with dominated superset pruning), falling back to a minimum-literal greedy set cover when product terms exceed `512`.
- **`synthesizer.ts`**: Translates minimized implicants directly into a laid-out circuit with shared inverter rails and balanced binary AND/OR trees, ready for immediate simulation and equivalence verification.

## 4. Static Timing Analysis (`src/engine/timing.ts`)

1. **Sequential Boundaries**: `DFF` and `SRLATCH` elements break combinational paths so clocked feedback dividers do not trigger false cycles.
2. **Cycle Detection**: 3-color DFS detects pure combinational loops and returns the exact cycle node set.
3. **Arrival / Required / Slack**: Kahn's topological sort computes longest arrival time (forward pass), required arrival time (backward pass), node slack (`RAT - AAT`), exact critical path backtracking, and estimated max safe frequency (`1000 / maxDelayNs` MHz).

## 5. Exporters (`src/engine/verilog.ts`, `src/engine/truthTable.ts`)

- **Verilog HDL**: Generates synthesizable `module` definitions with `#delay` annotations, continuous `assign` statements for combinational gates, and `always @(posedge clk)` blocks for D flip-flops.
- **IEEE VCD**: Emits standard `$date`, `$version`, `$timescale`, `$scope`, `$var`, and timestamped value-change blocks compatible with GTKWave and Surfer.
- **Truth Table CSV**: Exhaustively drives all $2^N$ input combinations ($N \le 6$) through the real simulator to verify settled outputs.
