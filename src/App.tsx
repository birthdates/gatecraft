import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeTiming,
  cloneCircuit,
  GATE_SPECS,
  LogicSimulator,
  PRESET_CIRCUITS,
  type Circuit,
  type CircuitNode,
  type GateType,
  type SimulationSnapshot,
} from './engine/index.js';
import { TopBar } from './components/TopBar.tsx';
import { ToolPalette } from './components/ToolPalette.tsx';
import { SchematicCanvas } from './components/SchematicCanvas.tsx';
import { InspectorPanel } from './components/InspectorPanel.tsx';
import { WaveformDrawer } from './components/WaveformDrawer.tsx';
import { BooleanStudioModal } from './components/BooleanStudioModal.tsx';
import { ExportModal } from './components/ExportModal.tsx';

export default function App() {
  const [activePresetId, setActivePresetId] = useState(PRESET_CIRCUITS[0].id);
  const [circuit, setCircuit] = useState<Circuit>(() => cloneCircuit(PRESET_CIRCUITS[0]));
  const [history, setHistory] = useState<Circuit[]>([]);
  const [future, setFuture] = useState<Circuit[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showTiming, setShowTiming] = useState(true);
  const [showBooleanStudio, setShowBooleanStudio] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const simRef = useRef<LogicSimulator>(new LogicSimulator(circuit));
  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => simRef.current.runUntil(40));

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const timing = useMemo(() => analyzeTiming(circuit), [circuit]);

  const rebuildSimulator = useCallback((nextCircuit: Circuit, settleToNs = 40) => {
    const sim = new LogicSimulator(nextCircuit);
    simRef.current = sim;
    setSnapshot(sim.runUntil(settleToNs));
  }, []);

  const commitCircuit = useCallback(
    (nextCircuit: Circuit, settleToNs?: number) => {
      setHistory((h) => [...h.slice(-29), cloneCircuit(circuit)]);
      setFuture([]);
      setCircuit(nextCircuit);
      rebuildSimulator(nextCircuit, settleToNs ?? Math.max(40, simRef.current.getTimeNs()));
    },
    [circuit, rebuildSimulator],
  );

  // Live clock runner when playing
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSnapshot(simRef.current.step(5));
    }, 180);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        e.preventDefault();
        handleDeleteNode(selectedNodeId);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSelectPreset = (id: string) => {
    const found = PRESET_CIRCUITS.find((p) => p.id === id);
    if (!found) return;
    const next = cloneCircuit(found);
    setActivePresetId(id);
    setSelectedNodeId(null);
    setIsRunning(id === 'binary_counter_2bit' || id === 'static_hazard_demo');
    setHistory([]);
    setFuture([]);
    setCircuit(next);
    rebuildSimulator(next, id === 'static_hazard_demo' ? 60 : id === 'binary_counter_2bit' ? 80 : 40);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [cloneCircuit(circuit), ...f]);
    setCircuit(prev);
    rebuildSimulator(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, cloneCircuit(circuit)]);
    setCircuit(next);
    rebuildSimulator(next);
  };

  const handleAddGate = (type: GateType) => {
    const spec = GATE_SPECS[type];
    const id = `${type.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
    const count = circuit.nodes.filter((n) => n.type === type).length + 1;
    const offset = (circuit.nodes.length % 6) * 24;
    const newNode: CircuitNode = {
      id,
      type,
      label: `${spec.shortLabel}${count}`,
      x: 240 + offset,
      y: 120 + offset,
      delayNs: spec.defaultDelayNs,
      value: type === 'CONST' ? 1 : type === 'INPUT' ? 0 : undefined,
      periodNs: type === 'CLOCK' ? 20 : undefined,
      state: spec.isSequential ? { q: 0, prevClk: 0 } : undefined,
    };
    const next = { ...circuit, nodes: [...circuit.nodes, newNode] };
    commitCircuit(next);
    setSelectedNodeId(id);
    notify(`Added ${spec.label}`);
  };

  const handleMoveNode = (id: string, x: number, y: number, commit = false) => {
    setCircuit((prev) => {
      const updated = {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
      };
      if (commit) {
        setHistory((h) => [...h.slice(-29), cloneCircuit(prev)]);
        setFuture([]);
      }
      return updated;
    });
  };

  const handleUpdateNode = (id: string, patch: Partial<CircuitNode>) => {
    const next = {
      ...circuit,
      nodes: circuit.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    };
    commitCircuit(next);
  };

  const handleDeleteNode = (id: string) => {
    const next = {
      ...circuit,
      nodes: circuit.nodes.filter((n) => n.id !== id),
      wires: circuit.wires.filter((w) => w.fromNodeId !== id && w.toNodeId !== id),
    };
    commitCircuit(next);
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const handleToggleInput = (id: string) => {
    const target = circuit.nodes.find((n) => n.id === id);
    if (!target || target.type !== 'INPUT') return;
    const nextVal = target.value === 1 ? 0 : 1;
    const nextCircuit = {
      ...circuit,
      nodes: circuit.nodes.map((n) => (n.id === id ? { ...n, value: nextVal as 0 | 1 } : n)),
    };
    setCircuit(nextCircuit);
    simRef.current.setInputValue(id, nextVal as 0 | 1);
    setSnapshot(simRef.current.step(Math.max(20, timing.maxDelayNs + 6)));
  };

  const handleConnectWire = (
    fromNodeId: string,
    fromPinId: string,
    toNodeId: string,
    toPinId: string,
  ) => {
    // Replace existing wire attached to the same input pin (single-driver rule)
    const filtered = circuit.wires.filter(
      (w) => !(w.toNodeId === toNodeId && w.toPinId === toPinId),
    );
    const wire = {
      id: `w_${Date.now().toString(36).slice(-5)}`,
      fromNodeId,
      fromPinId,
      toNodeId,
      toPinId,
    };
    commitCircuit({ ...circuit, wires: [...filtered, wire] });
  };

  const handleDeleteWire = (wireId: string) => {
    commitCircuit({
      ...circuit,
      wires: circuit.wires.filter((w) => w.id !== wireId),
    });
    notify('Wire disconnected');
  };

  const handleSynthesized = (synthesized: Circuit) => {
    commitCircuit(synthesized, 40);
    setSelectedNodeId(null);
    setIsRunning(false);
    notify(`Synthesized ${synthesized.nodes.length} nodes`);
  };

  const handleClearCanvas = () => {
    commitCircuit({
      id: 'custom_circuit',
      name: 'Untitled Schematic',
      description: 'Custom circuit built on the GateCraft canvas.',
      nodes: [],
      wires: [],
    }, 0);
    setSelectedNodeId(null);
    setIsRunning(false);
  };

  const selectedNode = circuit.nodes.find((n) => n.id === selectedNodeId) ?? null;

  return (
    <div className="app-shell">
      <TopBar
        presets={PRESET_CIRCUITS}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        isRunning={isRunning}
        onToggleRun={() => setIsRunning((r) => !r)}
        onStep={() => setSnapshot(simRef.current.step(10))}
        onReset={() => rebuildSimulator(circuit, 0)}
        timeNs={snapshot.timeNs}
        showTiming={showTiming}
        onToggleTiming={() => setShowTiming((t) => !t)}
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenBooleanStudio={() => setShowBooleanStudio(true)}
        onOpenExport={() => setShowExport(true)}
        onClearCanvas={handleClearCanvas}
      />

      <main className="workspace">
        <ToolPalette onAddGate={handleAddGate} />

        <div className="center-column">
          <SchematicCanvas
            circuit={circuit}
            snapshot={snapshot}
            timing={timing}
            showTiming={showTiming}
            isRunning={isRunning}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onMoveNode={handleMoveNode}
            onToggleInput={handleToggleInput}
            onConnectWire={handleConnectWire}
            onDeleteWire={handleDeleteWire}
          />
          <WaveformDrawer circuit={circuit} snapshot={snapshot} />
        </div>

        <InspectorPanel
          circuit={circuit}
          selectedNode={selectedNode}
          snapshot={snapshot}
          timing={timing}
          onUpdateNode={handleUpdateNode}
          onDeleteNode={handleDeleteNode}
          onToggleInput={handleToggleInput}
        />
      </main>

      {showBooleanStudio && (
        <BooleanStudioModal
          onClose={() => setShowBooleanStudio(false)}
          onSynthesize={handleSynthesized}
        />
      )}

      {showExport && (
        <ExportModal
          circuit={circuit}
          snapshot={snapshot}
          onClose={() => setShowExport(false)}
          onNotify={notify}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
