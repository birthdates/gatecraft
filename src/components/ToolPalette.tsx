import React from 'react';
import { GATE_PALETTE_GROUPS, GATE_SPECS, type GateType } from '../engine/index.js';

interface ToolPaletteProps {
  onAddGate: (type: GateType) => void;
}

export const ToolPalette: React.FC<ToolPaletteProps> = ({ onAddGate }) => {
  return (
    <aside className="palette">
      {GATE_PALETTE_GROUPS.map((group) => (
        <div key={group.category}>
          <div className="palette-section-title">{group.title}</div>
          <div className="palette-grid">
            {group.types.map((type) => {
              const spec = GATE_SPECS[type];
              return (
                <button
                  key={type}
                  className="palette-item"
                  onClick={() => onAddGate(type)}
                  title={`${spec.label} (${spec.defaultDelayNs}ns) — ${spec.description}`}
                >
                  <span className="palette-item-badge">{spec.shortLabel}</span>
                  <span className="palette-item-label">{spec.label.replace(' Gate', '')}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="palette-hint">
        <div>
          <strong>Controls</strong>
        </div>
        <div>• Click <strong>IN</strong> to toggle 0/1</div>
        <div>• Click output → input pin to wire</div>
        <div>• Click any wire to disconnect</div>
        <div>
          • <kbd>Del</kbd> removes selected gate
        </div>
        <div>• Drag canvas to pan · Wheel zoom</div>
      </div>
    </aside>
  );
};
