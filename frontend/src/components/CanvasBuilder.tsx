import { Maximize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactFlow, {
  Background,
  MiniMap,
  ReactFlowProvider,
  useReactFlow,
  type ReactFlowInstance,
} from "reactflow";
import "reactflow/dist/style.css";

import { useBuilderStore } from "../store";
import type { ComponentItem } from "../types";
import { nodeTypes, NODE_MINIMAP_COLORS } from "./nodes/CustomNodes";
import { DRAG_MIME } from "./Sidebar";

const defaultEdgeOptions = {
  type: "smoothstep",
  style: { stroke: "#94a3b8", strokeWidth: 1.75 },
};

type DragPayload =
  | ComponentItem
  | { systemType: "start" | "end" }
  | { quickAdd: "section" | "group" };

function ZoomControl() {
  const { zoomIn, zoomOut, fitView, getZoom } = useReactFlow();
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const id = setInterval(() => setZoom(Math.round(getZoom() * 100)), 250);
    return () => clearInterval(id);
  }, [getZoom]);

  const btn =
    "flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50";

  return (
    <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-1.5 py-1 shadow-sm">
      <button className={btn} onClick={() => zoomOut()} title="Zoom out">
        <Minus size={14} />
      </button>
      <span className="w-9 text-center text-xs font-medium text-slate-500">{zoom}%</span>
      <button className={btn} onClick={() => zoomIn()} title="Zoom in">
        <Plus size={14} />
      </button>
      <button className={btn} onClick={() => fitView({ padding: 0.2 })} title="Fit view">
        <Maximize2 size={13} />
      </button>
    </div>
  );
}

function CanvasInner() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { project } = useReactFlow();
  const instanceRef = useRef<ReactFlowInstance | null>(null);

  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addNodeFromComponent,
    addSystemNode,
    addSectionNode,
    addGroupNode,
    select,
    previewMode,
  } = useBuilderStore();

  const onDragOver = useCallback((event: React.DragEvent) => {
    if (previewMode) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, [previewMode]);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      if (previewMode) return;
      const raw = event.dataTransfer.getData(DRAG_MIME);
      if (!raw || !wrapperRef.current) return;

      const bounds = wrapperRef.current.getBoundingClientRect();
      const position = project({
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      });

      const parsed = JSON.parse(raw) as DragPayload;
      if ("systemType" in parsed) {
        addSystemNode(parsed.systemType, position);
      } else if ("quickAdd" in parsed) {
        if (parsed.quickAdd === "section") addSectionNode(position);
        else addGroupNode(position);
      } else {
        addNodeFromComponent(parsed, position);
      }
    },
    [project, addNodeFromComponent, addSystemNode, addSectionNode, addGroupNode, previewMode]
  );

  return (
    <div className="relative h-full w-full bg-[#f8fafc]" ref={wrapperRef}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        connectionLineStyle={{ stroke: "#6366f1", strokeWidth: 2 }}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={(instance) => (instanceRef.current = instance)}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={(_, node) => !previewMode && select({ kind: "node", id: node.id })}
        onEdgeClick={(_, edge) => !previewMode && select({ kind: "edge", id: edge.id })}
        onPaneClick={() => select(null)}
        selectNodesOnDrag={false}
        nodesDraggable={!previewMode}
        nodesConnectable={!previewMode}
        elementsSelectable={!previewMode}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={18} color="#cbd5e1" />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => NODE_MINIMAP_COLORS[n.type ?? ""] ?? "#cbd5e1"}
          maskColor="rgba(241, 245, 249, 0.6)"
          style={{ border: "1px solid #e2e8f0", borderRadius: 8 }}
        />
      </ReactFlow>
      {!previewMode && <ZoomControl />}
      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="rounded-md bg-white/90 px-4 py-2 text-sm text-slate-400 shadow">
            Drag a Start node and content from the left panel to begin building your path.
          </p>
        </div>
      )}
    </div>
  );
}

export function CanvasBuilder() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
