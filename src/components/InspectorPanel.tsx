import React from 'react';
import {
  GATE_SPECS,
  type Circuit,
  type CircuitNode,
  type SimulationSnapshot,
  type TimingReport,
} from '../engine/index.js';

interface InspectorPanelProps {
  circuit: Circuit;
  selectedNode: CircuitNode | null;
  snapshot: SimulationSnapshot;
  timing: TimingReport;
  onUpdateNode: (id: string, patch: Partial<CircuitNode>) => void;
  onDeleteNode: (id: string) => void;
  onToggleInput: (id: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  circuit,
  selectedNode,
  snapshot,
  timing,
  onUpdateNode,
  onDeleteNode,
  onToggleInput,
}) => {
  const nodeTiming = selectedNode ? timing.nodes[selectedNode.id] : null;

  return (
    <aside className="inspector">
      {/* Selected Component Card */}
      <div className="inspector-card">
        <div className="inspector-title">
          <span>Inspector</span>
          {selectedNode && (
            <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
              {selectedNode.type}
            </span>
          )}
        </div>

        {!selectedNode ? (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {circuit.description}
            <div style={{ marginTop: 8 }}>Select any gate on the canvas to edit delay, label, or probe settings.</div>
          </div>
        ) : (
          <>
            <div className="field-row">
              <label className="field-label">Label</label>
              <input
                className="field-input"
                value={selectedNode.label}
                onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
              />
            </div>

            {selectedNode.type === 'INPUT' && (
              <button className="btn btn-run" onClick={() => onToggleInput(selectedNode.id)}>
                Toggle Logic Value
              </button>
            )}

            {selectedNode.type === 'CONST' && (
              <div className="field-row">
                <label className="field-label">Constant Value</label>
                <select
                  className="field-input"
                  value={selectedNode.value ?? 0}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { value: Number(e.target.value) as 0 | 1 })
                  }
                >
                  <option value={0}>0 (LOW)</option>
                  <option value={1}>1 (HIGH)</option>
                </select>
              </div>
            )}

            {selectedNode.type === 'CLOCK' && (
              <div className="field-row">
                <label className="field-label">Half-Period (ns)</label>
                <input
                  className="field-input"
                  type="number"
                  min={2}
                  max={200}
                  value={selectedNode.periodNs ?? 20}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      periodNs: Math.max(2, Number(e.target.value) || 20),
                    })
                  }
                />
              </div>
            )}

            {selectedNode.type !== 'INPUT' &&
              selectedNode.type !== 'OUTPUT' &&
              selectedNode.type !== 'CONST' &&
              selectedNode.type !== 'CLOCK' && (
                <div className="field-row">
                  <label className="field-label">Propagation Delay (ns)</label>
                  <input
                    className="field-input"
                    type="number"
                    min={0}
                    max={100}
                    value={selectedNode.delayNs}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        delayNs: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </div>
              )}

            {nodeTiming && (
              <div className="metric-grid">
                <div className="metric-box">
                  <div className="metric-value">{nodeTiming.arrivalNs} ns</div>
                  <div className="metric-label">Arrival Time</div>
                </div>
                <div className="metric-box">
                  <div className={`metric-value ${nodeTiming.isCritical ? 'critical' : 'good'}`}>
                    {nodeTiming.slackNs} ns
                  </div>
                  <div className="metric-label">Slack</div>
                </div>
              </div>
            )}

            <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
              {GATE_SPECS[selectedNode.type].description}
            </div>

            <button
              className="btn btn-danger-active"
              onClick={() => onDeleteNode(selectedNode.id)}
              style={{ justifyContent: 'center' }}
            >
              Delete Component
            </button>
          </>
        )}
      </div>

      {/* Static Timing Analysis Card */}
      <div className="inspector-card">
        <div className="inspector-title">
          <span>Static Timing (STA)</span>
          <span style={{ color: timing.hasCombinationalCycle ? 'var(--critical)' : 'var(--sig-high)' }}>
            {timing.hasCombinationalCycle ? 'CYCLE' : 'DAG OK'}
          </span>
        </div>

        <div className="metric-grid">
          <div className="metric-box">
            <div className="metric-value critical">{timing.maxDelayNs} ns</div>
            <div className="metric-label">Critical Delay</div>
          </div>
          <div className="metric-box">
            <div className="metric-value good">
              {timing.maxFrequencyMHz ? `${timing.maxFrequencyMHz}` : '—'}
            </div>
            <div className="metric-label">Max MHz</div>
          </div>
        </div>

        {timing.criticalPathLabels.length > 0 && (
          <div>
            <div className="field-label" style={{ marginBottom: 5 }}>
              {timing.hasCombinationalCycle ? 'Cycle Nodes' : 'Critical Path'}
            </div>
            <div className="path-chips">
              {timing.criticalPathLabels.map((lbl, idx) => (
                <React.Fragment key={`${lbl}-${idx}`}>
                  <span className="path-chip">{lbl}</span>
                  {idx < timing.criticalPathLabels.length - 1 && (
                    <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>→</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Glitch / Hazard Detector Card */}
      <div className="inspector-card">
        <div className="inspector-title">
          <span>Hazard / Glitch Log</span>
          <span style={{ fontFamily: 'var(--font-mono)', color: snapshot.glitches.length > 0 ? 'var(--sig-x)' : 'var(--text-muted)' }}>
            {snapshot.glitches.length}
          </span>
        </div>

        {snapshot.glitches.length === 0 ? (
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            No transient glitches detected (pulse width ≤ 6ns). Try the{' '}
            <strong>Static-1 Hazard / Glitch Demo</strong> preset.
          </div>
        ) : (
          <div className="glitch-list">
            {snapshot.glitches.slice(-6).map((g, i) => (
              <div key={`${g.nodeId}-${g.startTimeNs}-${i}`} className="glitch-item">
                ⚠ <strong>{g.label}</strong>: {g.fromValue}→{g.pulseValue}→{g.fromValue} ({g.durationNs}ns @ {g.startTimeNs}ns)
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
