import React, { useState } from 'react';
import {
  GATE_SPECS,
  pinKey,
  type Circuit,
  type LogicValue,
  type SimulationSnapshot,
} from '../engine/index.js';

interface WaveformDrawerProps {
  circuit: Circuit;
  snapshot: SimulationSnapshot;
}

function buildWaveSvgPath(
  transitions: { timeNs: number; value: LogicValue }[],
  maxTime: number,
  width: number,
): string {
  if (transitions.length === 0 || maxTime <= 0) return '';
  const yHigh = 7;
  const yLow = 25;
  const yMid = 16;
  const valY = (v: LogicValue) => (v === 1 ? yHigh : v === 0 ? yLow : yMid);

  const scaleX = (t: number) => Math.min(width, (t / maxTime) * width);
  let d = `M 0 ${valY(transitions[0].value)}`;
  let prevY = valY(transitions[0].value);

  for (let i = 1; i < transitions.length; i++) {
    const x = scaleX(transitions[i].timeNs);
    const nextY = valY(transitions[i].value);
    d += ` L ${x} ${prevY} L ${x} ${nextY}`;
    prevY = nextY;
  }
  d += ` L ${width} ${prevY}`;
  return d;
}

export const WaveformDrawer: React.FC<WaveformDrawerProps> = ({ circuit, snapshot }) => {
  const [collapsed, setCollapsed] = useState(false);

  const channels: { id: string; label: string; kind: string }[] = [];
  for (const node of circuit.nodes) {
    if (node.type === 'INPUT' || node.type === 'CLOCK') {
      channels.push({ id: pinKey(node.id, 'out'), label: node.label, kind: node.type });
    } else if (node.type === 'OUTPUT') {
      channels.push({ id: pinKey(node.id, 'in'), label: node.label, kind: 'OUTPUT' });
    } else if (node.probe) {
      const outPin = GATE_SPECS[node.type].outputs[0];
      if (outPin) {
        channels.push({ id: pinKey(node.id, outPin.id), label: node.label, kind: node.type });
      }
    }
  }

  const maxTime = Math.max(40, snapshot.timeNs);
  const svgW = 900;

  return (
    <section className={`waveform-drawer ${collapsed ? 'collapsed' : ''}`}>
      <div className="waveform-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Logic Analyzer Waveforms</strong>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
            0 → {maxTime} ns · {channels.length} channels · {snapshot.eventsProcessed} events
          </span>
          {snapshot.glitches.length > 0 && (
            <span style={{ color: '#fcd34d', fontSize: 11, fontWeight: 600 }}>
              ⚠ {snapshot.glitches.length} glitch{snapshot.glitches.length === 1 ? '' : 'es'}
            </span>
          )}
        </div>
        <button className="btn btn-icon" onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? '▲ Expand' : '▼ Collapse'}
        </button>
      </div>

      {!collapsed && (
        <div className="waveform-body">
          {channels.length === 0 ? (
            <div style={{ padding: 14, color: 'var(--text-muted)', fontSize: 12 }}>
              Add INPUT, CLOCK, or OUTPUT nodes to inspect waveforms.
            </div>
          ) : (
            channels.map((ch) => {
              const history = snapshot.waveforms[ch.id] ?? [];
              const currentVal = snapshot.pinValues[ch.id] ?? 'X';
              const stroke =
                ch.kind === 'CLOCK'
                  ? '#38bdf8'
                  : ch.kind === 'OUTPUT'
                    ? '#10b981'
                    : '#94a3b8';

              const badgeBg =
                currentVal === 1
                  ? 'rgba(16,185,129,0.2)'
                  : currentVal === 0
                    ? 'rgba(71,85,105,0.35)'
                    : 'rgba(245,158,11,0.2)';
              const badgeColor =
                currentVal === 1 ? '#6ee7b7' : currentVal === 0 ? '#cbd5e1' : '#fcd34d';

              return (
                <div className="waveform-row" key={ch.id}>
                  <div className="waveform-label">
                    <span title={ch.label}>{ch.label}</span>
                    <span
                      className="waveform-val-badge"
                      style={{ background: badgeBg, color: badgeColor }}
                    >
                      {currentVal}
                    </span>
                  </div>
                  <div className="waveform-track">
                    <svg
                      viewBox={`0 0 ${svgW} 32`}
                      preserveAspectRatio="none"
                      style={{ width: '100%', height: '100%', display: 'block' }}
                    >
                      {/* Vertical time gridlines */}
                      {[0.25, 0.5, 0.75].map((frac) => (
                        <line
                          key={frac}
                          x1={svgW * frac}
                          y1={0}
                          x2={svgW * frac}
                          y2={32}
                          stroke="#151f31"
                          strokeWidth={1}
                        />
                      ))}

                      {/* Signal Trace */}
                      <path
                        d={buildWaveSvgPath(history, maxTime, svgW)}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={2}
                      />

                      {/* Highlight detected glitch pulses */}
                      {history
                        .filter((t) => t.isGlitch)
                        .map((t, idx) => (
                          <circle
                            key={`${ch.id}-g-${idx}`}
                            cx={(t.timeNs / maxTime) * svgW}
                            cy={16}
                            r={4.5}
                            fill="#f59e0b"
                            stroke="#090d16"
                            strokeWidth={1.2}
                          >
                            <title>Glitch @ {t.timeNs}ns</title>
                          </circle>
                        ))}
                    </svg>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
