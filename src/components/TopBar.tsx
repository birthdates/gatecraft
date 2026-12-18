import React from 'react';
import type { Circuit } from '../engine/index.js';

interface TopBarProps {
  presets: Circuit[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  isRunning: boolean;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  timeNs: number;
  showTiming: boolean;
  onToggleTiming: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenBooleanStudio: () => void;
  onOpenExport: () => void;
  onClearCanvas: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  presets,
  activePresetId,
  onSelectPreset,
  isRunning,
  onToggleRun,
  onStep,
  onReset,
  timeNs,
  showTiming,
  onToggleTiming,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenBooleanStudio,
  onOpenExport,
  onClearCanvas,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-group">
        <div className="brand">
          <div className="brand-mark">GC</div>
          <div>
            <div className="brand-title">GateCraft</div>
            <div className="brand-sub">Logic · Timing · HDL</div>
          </div>
        </div>

        <select
          className="preset-select"
          value={activePresetId}
          onChange={(e) => onSelectPreset(e.target.value)}
          aria-label="Select circuit preset"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <button className="btn btn-icon" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
          ↶
        </button>
        <button className="btn btn-icon" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
          ↷
        </button>
        <button className="btn" onClick={onClearCanvas} title="Clear schematic canvas">
          Clear
        </button>
      </div>

      <div className="topbar-group">
        <button
          className={`btn ${isRunning ? 'btn-active' : 'btn-run'}`}
          onClick={onToggleRun}
          title="Play / Pause live simulation"
        >
          {isRunning ? '⏸ Pause' : '▶ Run'}
        </button>
        <button className="btn" onClick={onStep} title="Advance simulation by +10 ns">
          ⏭ +10ns
        </button>
        <button className="btn" onClick={onReset} title="Reset simulation clock to 0 ns">
          ↺ Reset
        </button>
        <div className="time-readout" title="Simulation timestamp">
          t = {timeNs} ns
        </div>
      </div>

      <div className="topbar-group">
        <button
          className={`btn ${showTiming ? 'btn-danger-active' : ''}`}
          onClick={onToggleTiming}
          title="Overlay Static Timing Analysis critical path"
        >
          ⏱ Critical Path
        </button>
        <button className="btn btn-primary" onClick={onOpenBooleanStudio}>
          ∑ Boolean Studio
        </button>
        <button className="btn" onClick={onOpenExport}>
          ↓ Export
        </button>
      </div>
    </header>
  );
};
