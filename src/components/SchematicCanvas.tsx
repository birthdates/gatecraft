import React, { useRef, useState } from 'react';
import {
  GATE_SPECS,
  getPinPosition,
  pinKey,
  type Circuit,
  type CircuitNode,
  type LogicValue,
  type SimulationSnapshot,
  type TimingReport,
} from '../engine/index.js';

interface SchematicCanvasProps {
  circuit: Circuit;
  snapshot: SimulationSnapshot;
  timing: TimingReport;
  showTiming: boolean;
  isRunning: boolean;
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number, commit?: boolean) => void;
  onToggleInput: (id: string) => void;
  onConnectWire: (fromNodeId: string, fromPinId: string, toNodeId: string, toPinId: string) => void;
  onDeleteWire: (wireId: string) => void;
}

interface PendingWire {
  fromNodeId: string;
  fromPinId: string;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

function signalColor(v: LogicValue | undefined): string {
  if (v === 1) return '#10b981';
  if (v === 0) return '#475569';
  if (v === 'Z') return '#a78bfa';
  return '#f59e0b';
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(46, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

const SNAP = 10;
const snap = (n: number) => Math.round(n / SNAP) * SNAP;

export const SchematicCanvas: React.FC<SchematicCanvasProps> = ({
  circuit,
  snapshot,
  timing,
  showTiming,
  isRunning,
  selectedNodeId,
  onSelectNode,
  onMoveNode,
  onToggleInput,
  onConnectWire,
  onDeleteWire,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const dragNodeRef = useRef<{
    id: string;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null);

  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.target === svgRef.current) {
      if (pendingWire) {
        setPendingWire(null);
        return;
      }
      onSelectNode(null);
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pendingWire) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setPendingWire({ ...pendingWire, currX: pt.x, currY: pt.y });
      return;
    }

    if (dragNodeRef.current) {
      const pt = clientToWorld(e.clientX, e.clientY);
      const nextX = snap(pt.x - dragNodeRef.current.offsetX);
      const nextY = snap(pt.y - dragNodeRef.current.offsetY);
      dragNodeRef.current.moved = true;
      onMoveNode(dragNodeRef.current.id, nextX, nextY, false);
      return;
    }

    if (isPanning && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
    }
  };

  const handleSvgPointerUp = () => {
    if (dragNodeRef.current) {
      const node = circuit.nodes.find((n) => n.id === dragNodeRef.current!.id);
      if (node && dragNodeRef.current.moved) {
        onMoveNode(node.id, node.x, node.y, true);
      }
      dragNodeRef.current = null;
    }
    setIsPanning(false);
    panStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.min(2.2, Math.max(0.45, Number((z * factor).toFixed(2)))));
  };

  const handleFitView = () => {
    if (circuit.nodes.length === 0) {
      setPan({ x: 30, y: 20 });
      setZoom(1);
      return;
    }
    const minX = Math.min(...circuit.nodes.map((n) => n.x)) - 40;
    const minY = Math.min(...circuit.nodes.map((n) => n.y)) - 40;
    const maxX = Math.max(...circuit.nodes.map((n) => n.x + GATE_SPECS[n.type].width)) + 40;
    const maxY = Math.max(...circuit.nodes.map((n) => n.y + GATE_SPECS[n.type].height)) + 40;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scaleX = rect.width / Math.max(200, maxX - minX);
    const scaleY = rect.height / Math.max(160, maxY - minY);
    const nextZoom = Math.min(1.25, Math.max(0.45, Math.min(scaleX, scaleY) * 0.92));
    setZoom(nextZoom);
    setPan({
      x: (rect.width - (maxX - minX) * nextZoom) / 2 - minX * nextZoom,
      y: (rect.height - (maxY - minY) * nextZoom) / 2 - minY * nextZoom,
    });
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: CircuitNode) => {
    e.stopPropagation();
    onSelectNode(node.id);
    const pt = clientToWorld(e.clientX, e.clientY);
    dragNodeRef.current = {
      id: node.id,
      offsetX: pt.x - node.x,
      offsetY: pt.y - node.y,
      moved: false,
    };
  };

  const handleOutputPinClick = (e: React.MouseEvent, node: CircuitNode, pinId: string) => {
    e.stopPropagation();
    const pos = getPinPosition(node, pinId);
    if (!pos) return;
    setPendingWire({
      fromNodeId: node.id,
      fromPinId: pinId,
      startX: pos.x,
      startY: pos.y,
      currX: pos.x,
      currY: pos.y,
    });
  };

  const handleInputPinClick = (e: React.MouseEvent, node: CircuitNode, pinId: string) => {
    e.stopPropagation();
    if (!pendingWire) return;
    if (pendingWire.fromNodeId !== node.id) {
      onConnectWire(pendingWire.fromNodeId, pendingWire.fromPinId, node.id, pinId);
    }
    setPendingWire(null);
  };

  const criticalWireSet = new Set(showTiming ? timing.criticalPathWireIds : []);
  const criticalNodeSet = new Set(showTiming ? timing.criticalPathNodeIds : []);
  const nodeMap = new Map(circuit.nodes.map((n) => [n.id, n]));

  return (
    <div className="canvas-wrapper">
      <svg
        ref={svgRef}
        className={`canvas-svg ${isPanning ? 'panning' : ''} ${pendingWire ? 'wiring' : ''}`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onWheel={handleWheel}
      >
        <defs>
          <filter id="glow-high" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-crit" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Wires */}
          {circuit.wires.map((wire) => {
            const fromNode = nodeMap.get(wire.fromNodeId);
            const toNode = nodeMap.get(wire.toNodeId);
            if (!fromNode || !toNode) return null;
            const p1 = getPinPosition(fromNode, wire.fromPinId);
            const p2 = getPinPosition(toNode, wire.toPinId);
            if (!p1 || !p2) return null;

            const d = bezierPath(p1.x, p1.y, p2.x, p2.y);
            const val = snapshot.wireValues[wire.id];
            const isCrit = criticalWireSet.has(wire.id);
            const stroke = isCrit ? '#f43f5e' : signalColor(val);
            const filter = isCrit ? 'url(#glow-crit)' : val === 1 ? 'url(#glow-high)' : undefined;

            return (
              <g key={wire.id}>
                <path
                  d={d}
                  className="wire-path"
                  stroke={stroke}
                  strokeWidth={isCrit ? 3.5 : val === 1 ? 2.6 : 2}
                  strokeDasharray={isCrit ? '8 5' : undefined}
                  filter={filter}
                />
                <path
                  d={d}
                  className="wire-hit"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteWire(wire.id);
                  }}
                >
                  <title>Click to delete wire ({wire.id})</title>
                </path>
              </g>
            );
          })}

          {/* Pending Wire Preview */}
          {pendingWire && (
            <path
              d={bezierPath(
                pendingWire.startX,
                pendingWire.startY,
                pendingWire.currX,
                pendingWire.currY,
              )}
              className="wire-path"
              stroke="#38bdf8"
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          )}

          {/* Nodes */}
          {circuit.nodes.map((node) => {
            const spec = GATE_SPECS[node.type];
            const isSelected = node.id === selectedNodeId;
            const isCrit = criticalNodeSet.has(node.id);
            const outVal =
              node.type === 'OUTPUT'
                ? snapshot.pinValues[pinKey(node.id, 'in')]
                : snapshot.pinValues[pinKey(node.id, spec.outputs[0]?.id ?? 'out')];

            const borderColor = isCrit
              ? '#f43f5e'
              : isSelected
                ? '#38bdf8'
                : node.type === 'OUTPUT' && outVal === 1
                  ? '#10b981'
                  : '#2e3f5e';

            const bgFill =
              node.type === 'INPUT' && outVal === 1
                ? '#0d2e24'
                : node.type === 'OUTPUT' && outVal === 1
                  ? '#0c2f25'
                  : '#121a2b';

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="node-group"
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (node.type === 'INPUT') onToggleInput(node.id);
                }}
              >
                {/* Node body */}
                <rect
                  width={spec.width}
                  height={spec.height}
                  rx={node.type === 'INPUT' || node.type === 'OUTPUT' ? 22 : 9}
                  fill={bgFill}
                  stroke={borderColor}
                  strokeWidth={isSelected || isCrit ? 2.2 : 1.4}
                  filter={isCrit ? 'url(#glow-crit)' : undefined}
                />

                {/* Top accent bar for sequential or clock */}
                {(spec.isSequential || node.type === 'CLOCK') && (
                  <rect
                    x={1}
                    y={1}
                    width={spec.width - 2}
                    height={4}
                    rx={2}
                    fill={node.type === 'CLOCK' ? '#38bdf8' : '#a78bfa'}
                    opacity={0.75}
                  />
                )}

                {/* Gate type badge or Interactive Toggle value */}
                {node.type === 'INPUT' ? (
                  <g
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleInput(node.id);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <text
                      x={spec.width / 2 - 12}
                      y={spec.height / 2 + 4}
                      textAnchor="middle"
                      fill="#e6edf7"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      {node.label}
                    </text>
                    <circle
                      cx={spec.width - 20}
                      cy={spec.height / 2}
                      r={10}
                      fill={outVal === 1 ? '#10b981' : '#334155'}
                    />
                    <text
                      x={spec.width - 20}
                      y={spec.height / 2 + 4}
                      textAnchor="middle"
                      fill={outVal === 1 ? '#042016' : '#cbd5e1'}
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {outVal === 1 ? '1' : '0'}
                    </text>
                  </g>
                ) : node.type === 'OUTPUT' ? (
                  <g>
                    <circle
                      cx={20}
                      cy={spec.height / 2}
                      r={9}
                      fill={signalColor(outVal)}
                      filter={outVal === 1 ? 'url(#glow-high)' : undefined}
                    />
                    <text
                      x={20}
                      y={spec.height / 2 + 3.5}
                      textAnchor="middle"
                      fill={outVal === 1 ? '#042016' : '#0f172a'}
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {outVal ?? 'X'}
                    </text>
                    <text
                      x={spec.width / 2 + 12}
                      y={spec.height / 2 + 4}
                      textAnchor="middle"
                      fill="#e6edf7"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      {node.label}
                    </text>
                  </g>
                ) : (
                  <>
                    <text
                      x={spec.width / 2}
                      y={spec.height / 2 - 2}
                      textAnchor="middle"
                      fill="#e6edf7"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {spec.shortLabel}
                    </text>
                    <text
                      x={spec.width / 2}
                      y={spec.height / 2 + 12}
                      textAnchor="middle"
                      fill="#7d90b0"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9.5"
                    >
                      {node.type === 'CONST'
                        ? String(node.value ?? 0)
                        : node.type === 'CLOCK'
                          ? `${(node.periodNs ?? 20) * 2}ns`
                          : `${node.delayNs}ns`}
                    </text>
                    <text
                      x={spec.width / 2}
                      y={-7}
                      textAnchor="middle"
                      fill={isCrit ? '#fda4af' : '#6b7fa1'}
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9.5"
                    >
                      {node.label}
                    </text>
                  </>
                )}

                {/* Input Pins */}
                {spec.inputs.map((pin) => {
                  const py = spec.height * pin.offsetRatio;
                  const pv = snapshot.pinValues[pinKey(node.id, pin.id)];
                  return (
                    <g key={pin.id}>
                      <circle
                        cx={0}
                        cy={py}
                        r={5}
                        fill={signalColor(pv)}
                        stroke="#090d16"
                        strokeWidth={1.6}
                        className="pin-circle"
                        onClick={(e) => handleInputPinClick(e, node, pin.id)}
                      >
                        <title>Input {pin.label} ({pv ?? 'X'}) — click to finish wire</title>
                      </circle>
                      {spec.inputs.length > 1 && (
                        <text
                          x={9}
                          y={py + 3}
                          fill="#64748b"
                          fontFamily="JetBrains Mono, monospace"
                          fontSize="8.5"
                        >
                          {pin.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Output Pins */}
                {spec.outputs.map((pin) => {
                  const py = spec.height * pin.offsetRatio;
                  const pv = snapshot.pinValues[pinKey(node.id, pin.id)];
                  return (
                    <g key={pin.id}>
                      <circle
                        cx={spec.width}
                        cy={py}
                        r={5}
                        fill={signalColor(pv)}
                        stroke="#090d16"
                        strokeWidth={1.6}
                        className="pin-circle"
                        onClick={(e) => handleOutputPinClick(e, node, pin.id)}
                      >
                        <title>Output {pin.label} ({pv ?? 'X'}) — click to start wire</title>
                      </circle>
                      {spec.outputs.length > 1 && (
                        <text
                          x={spec.width - 9}
                          y={py + 3}
                          textAnchor="end"
                          fill="#64748b"
                          fontFamily="JetBrains Mono, monospace"
                          fontSize="8.5"
                        >
                          {pin.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Top status badge */}
      <div className="canvas-status-pill">
        <span className={`status-dot ${isRunning ? '' : 'paused'}`} />
        <span>{circuit.name}</span>
        <span style={{ color: '#475569' }}>·</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
          {circuit.nodes.length} nodes / {circuit.wires.length} wires
        </span>
        {snapshot.oscillationDetected && (
          <span style={{ color: '#f59e0b', fontWeight: 600 }}>⚠ Oscillation Guard</span>
        )}
      </div>

      {/* Bottom zoom bar */}
      <div className="canvas-overlay-bar">
        <button className="btn btn-icon" onClick={() => setZoom((z) => Math.max(0.45, z - 0.12))}>
          −
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, minWidth: 42, textAlign: 'center' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button className="btn btn-icon" onClick={() => setZoom((z) => Math.min(2.2, z + 0.12))}>
          +
        </button>
        <button className="btn" onClick={handleFitView}>
          Fit
        </button>
        {pendingWire && (
          <button className="btn btn-danger-active" onClick={() => setPendingWire(null)}>
            Cancel Wire
          </button>
        )}
      </div>
    </div>
  );
};
