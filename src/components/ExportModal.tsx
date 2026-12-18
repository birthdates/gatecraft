import React, { useMemo, useState } from 'react';
import {
  exportVCD,
  exportVerilog,
  formatTruthTableCsv,
  generateTruthTable,
  type Circuit,
  type SimulationSnapshot,
} from '../engine/index.js';

interface ExportModalProps {
  circuit: Circuit;
  snapshot: SimulationSnapshot;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type TabKey = 'verilog' | 'vcd' | 'json' | 'csv';

export const ExportModal: React.FC<ExportModalProps> = ({
  circuit,
  snapshot,
  onClose,
  onNotify,
}) => {
  const [tab, setTab] = useState<TabKey>('verilog');

  const content = useMemo(() => {
    switch (tab) {
      case 'verilog':
        return { text: exportVerilog(circuit), ext: 'v', mime: 'text/plain' };
      case 'vcd':
        return { text: exportVCD(circuit, snapshot), ext: 'vcd', mime: 'text/plain' };
      case 'json':
        return { text: JSON.stringify(circuit, null, 2), ext: 'json', mime: 'application/json' };
      case 'csv': {
        try {
          const table = generateTruthTable(circuit, 6);
          return { text: formatTruthTableCsv(table), ext: 'csv', mime: 'text/csv' };
        } catch (err) {
          return {
            text: `// ${err instanceof Error ? err.message : String(err)}`,
            ext: 'csv',
            mime: 'text/plain',
          };
        }
      }
    }
  }, [tab, circuit, snapshot]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content.text);
    onNotify(`Copied ${tab.toUpperCase()} to clipboard`);
  };

  const handleDownload = () => {
    const blob = new Blob([content.text], { type: content.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${circuit.id || 'gatecraft'}.${content.ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${a.download}`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Export Netlist, HDL & Waveforms</div>
          <button className="btn btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="tab-bar">
            {(['verilog', 'vcd', 'json', 'csv'] as TabKey[]).map((key) => (
              <button
                key={key}
                className={`btn ${tab === key ? 'btn-active' : ''}`}
                onClick={() => setTab(key)}
              >
                {key === 'verilog'
                  ? 'Verilog HDL (.v)'
                  : key === 'vcd'
                    ? 'Waveform VCD (.vcd)'
                    : key === 'json'
                      ? 'JSON Netlist'
                      : 'Truth Table CSV'}
              </button>
            ))}
          </div>

          <pre className="code-box">{content.text}</pre>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={handleCopy}>
            Copy
          </button>
          <button className="btn btn-primary" onClick={handleDownload}>
            Download .{content.ext}
          </button>
        </div>
      </div>
    </div>
  );
};
