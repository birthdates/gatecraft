import React, { useMemo, useState } from 'react';
import {
  buildKarnaughMap,
  minimizeExpression,
  synthesizeFromMinimization,
  type Circuit,
} from '../engine/index.js';

interface BooleanStudioModalProps {
  onClose: () => void;
  onSynthesize: (circuit: Circuit) => void;
}

const EXAMPLES = [
  { label: 'Majority Voter', expr: '(A & B) | (B & C) | (A & C)' },
  { label: 'Redundant SOP', expr: '(!A & B & C) | (A & !B & C) | (A & B & !C) | (A & B & C)' },
  { label: 'Hazard-Free Mux', expr: '(!S & A) | (S & B) | (A & B)' },
  { label: '4-Var Simplification', expr: '(!A & !B & !C & D) | (!A & !B & C & D) | (A & !B & !C & D) | (A & !B & C & D) | (A & B & C & !D)' },
];

export const BooleanStudioModal: React.FC<BooleanStudioModalProps> = ({
  onClose,
  onSynthesize,
}) => {
  const [expression, setExpression] = useState(
    '(!A & B & C) | (A & !B & C) | (A & B & !C) | (A & B & C)',
  );
  const [outputName, setOutputName] = useState('F');

  const analysis = useMemo(() => {
    try {
      const result = minimizeExpression(expression);
      const kmap = buildKarnaughMap(result.variables, result.minterms, result.dontCares);
      return { result, kmap, error: null as string | null };
    } catch (err) {
      return {
        result: null,
        kmap: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [expression]);

  const handleSynthesize = () => {
    if (!analysis.result) return;
    const { circuit } = synthesizeFromMinimization(analysis.result, outputName || 'F');
    onSynthesize(circuit);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">∑ Boolean Algebra, Quine–McCluskey & K-Map Studio</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Minimize any expression (supports !, ~, &, |, ^, +, *, &apos;, NOT, AND, OR, XOR) and synthesize gates directly to the canvas.
            </div>
          </div>
          <button className="btn btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {/* Quick examples */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                className="btn"
                style={{ fontSize: 11 }}
                onClick={() => setExpression(ex.expr)}
              >
                {ex.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="field-input"
              style={{ flex: 1, fontSize: 13.5, padding: '10px 12px' }}
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
              placeholder="e.g. (A & B) | (!A & C)"
            />
            <input
              className="field-input"
              style={{ width: 84, textAlign: 'center', fontSize: 13 }}
              value={outputName}
              onChange={(e) => setOutputName(e.target.value.slice(0, 6))}
              title="Output probe name"
            />
          </div>

          {analysis.error && (
            <div
              style={{
                padding: 10,
                borderRadius: 8,
                background: 'rgba(244,63,94,0.12)',
                border: '1px solid rgba(244,63,94,0.4)',
                color: '#fda4af',
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
              }}
            >
              {analysis.error}
            </div>
          )}

          {analysis.result && (
            <>
              {/* Summary Metrics */}
              <div className="metric-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                <div className="metric-box">
                  <div className="metric-value" style={{ color: 'var(--accent)', fontSize: 13 }}>
                    {analysis.result.variables.join(', ') || 'const'}
                  </div>
                  <div className="metric-label">Variables</div>
                </div>
                <div className="metric-box">
                  <div className="metric-value">{analysis.result.minterms.length}</div>
                  <div className="metric-label">Minterms (ON)</div>
                </div>
                <div className="metric-box">
                  <div className="metric-value good">{analysis.result.reductionPercent}%</div>
                  <div className="metric-label">Literal Reduction</div>
                </div>
                <div className="metric-box">
                  <div className="metric-value">{analysis.result.selectedImplicants.length}</div>
                  <div className="metric-label">Prime Implicants</div>
                </div>
              </div>

              {/* Minimized SOP Output */}
              <div className="inspector-card">
                <div className="inspector-title">Minimal Sum-of-Products (SOP)</div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 14,
                    color: '#6ee7b7',
                    fontWeight: 600,
                  }}
                >
                  {outputName || 'F'} = {analysis.result.minimalSop}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  Canonical ({analysis.result.originalLiteralCount} literals) → Minimal ({analysis.result.minimalLiteralCount} literals)
                </div>
              </div>

              {/* Side by side K-Map and Prime Implicants */}
              <div style={{ display: 'grid', gridTemplateColumns: analysis.kmap ? 'auto 1fr' : '1fr', gap: 16, alignItems: 'start' }}>
                {analysis.kmap && (
                  <div className="inspector-card">
                    <div className="inspector-title">Karnaugh Map (Gray Code)</div>
                    <table className="kmap-grid">
                      <thead>
                        <tr>
                          <th style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            {analysis.kmap.rowVars.join('')} \ {analysis.kmap.colVars.join('')}
                          </th>
                          {analysis.kmap.colLabels.map((cl) => (
                            <th key={cl} style={{ color: 'var(--accent)', fontSize: 11 }}>
                              {cl}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.kmap.cells.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <th style={{ color: 'var(--accent)', fontSize: 11 }}>
                              {analysis.kmap!.rowLabels[rIdx]}
                            </th>
                            {row.map((cell) => (
                              <td
                                key={cell.minterm}
                                className={cell.value === 1 ? 'kmap-cell-1' : 'kmap-cell-0'}
                              >
                                {cell.value}
                                <span className="kmap-cell-meta">m{cell.minterm}</span>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="inspector-card">
                  <div className="inspector-title">Quine–McCluskey Prime Implicants</div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Pattern</th>
                        <th>Minterms</th>
                        <th>Term</th>
                        <th>Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.result.primeImplicants.map((pi) => {
                        const selected = analysis.result!.selectedImplicants.some(
                          (s) => s.pattern === pi.pattern,
                        );
                        return (
                          <tr key={pi.pattern}>
                            <td style={{ color: 'var(--accent)' }}>{pi.pattern}</td>
                            <td>{pi.minterms.join(', ')}</td>
                            <td style={{ color: '#e6edf7' }}>{pi.expression}</td>
                            <td>
                              {pi.isEssential ? (
                                <span style={{ color: '#34d399' }}>Essential</span>
                              ) : selected ? (
                                <span style={{ color: '#38bdf8' }}>Petrick Cover</span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>Redundant</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!analysis.result}
            onClick={handleSynthesize}
          >
            ⚡ Synthesize Minimal Circuit to Canvas
          </button>
        </div>
      </div>
    </div>
  );
};
