import { CheckSquare, Flag, FlagOff, Layers, Square } from "lucide-react";
import { Handle, Position, type NodeProps } from "reactflow";

import { useBuilderStore, type FlowNodeData } from "../../store";

// Inline styles (not Tailwind classes) for anything that must always render
// correctly regardless of the CSS pipeline — the colored header bar is the
// single most important visual cue from the mockup, so it can't be allowed
// to silently fail.
const ACCENT = {
  unit: "#2563eb", // blue
  assessment: "#7e22ce", // purple
} as const;

const cardStyle: React.CSSProperties = {
  minWidth: 240,
  borderRadius: 10,
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
  overflow: "hidden",
  fontFamily: "inherit",
};

const cardStyleSelected: React.CSSProperties = {
  ...cardStyle,
  border: "1.5px solid #6366f1",
  boxShadow: "0 0 0 3px rgba(99, 102, 241, 0.15)",
};

const headerStyle = (accent: string): React.CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 10px",
  background: accent,
  color: "#fff",
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: "0.03em",
  textTransform: "uppercase",
});

const bodyStyle: React.CSSProperties = { padding: "10px 12px" };
const labelStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: "#1e293b" };
const metaStyle: React.CSSProperties = { fontSize: 11.5, color: "#64748b", marginTop: 3 };
const handleStyle: React.CSSProperties = { background: "#94a3b8", width: 8, height: 8 };

function BaseCard({
  accent,
  icon,
  title,
  data,
  selected,
}: {
  accent: string;
  icon: React.ReactNode;
  title: string;
  data: FlowNodeData;
  selected?: boolean;
}) {
  return (
    <div style={selected ? cardStyleSelected : cardStyle}>
      <div style={headerStyle(accent)}>
        {icon}
        <span>{title}</span>
      </div>
      <div style={bodyStyle}>
        <div style={labelStyle}>{data.label}</div>
        {data.description && (
          <div style={{ ...metaStyle, color: "#94a3b8" }}>{data.description}</div>
        )}
        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          {!!data.config?.approximateDurationMinutes && (
            <span style={metaStyle}>{data.config.approximateDurationMinutes} min</span>
          )}
          {data.config?.assessment && (
            <span style={metaStyle}>
              Pass {data.config.assessment.passingScore}/{data.config.assessment.maxScore}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function StartNode({ data, selected }: NodeProps<FlowNodeData>) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        padding: "8px 18px",
        background: "#16a34a",
        color: "#fff",
        fontSize: 13,
        fontWeight: 600,
        boxShadow: selected ? "0 0 0 3px rgba(99, 102, 241, 0.25)" : "0 1px 2px rgba(0,0,0,0.08)",
      }}
    >
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
      <Flag size={14} />
      {data.label || "Start"}
    </div>
  );
}

export function EndNode({ data, selected }: NodeProps<FlowNodeData>) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        borderRadius: 999,
        padding: "8px 18px",
        background: "#334155",
        color: "#fff",
        fontSize: 13,
        fontWeight: 600,
        boxShadow: selected ? "0 0 0 3px rgba(99, 102, 241, 0.25)" : "0 1px 2px rgba(0,0,0,0.08)",
      }}
    >
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <FlagOff size={14} />
      {data.label || "Complete"}
    </div>
  );
}

export function UnitNode(props: NodeProps<FlowNodeData>) {
  return (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <BaseCard
        accent={ACCENT.unit}
        icon={<Square size={13} strokeWidth={2.5} />}
        title="Unit"
        data={props.data}
        selected={props.selected}
      />
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
    </>
  );
}

export function AssessmentNode(props: NodeProps<FlowNodeData>) {
  return (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <BaseCard
        accent={ACCENT.assessment}
        icon={<CheckSquare size={13} strokeWidth={2.5} />}
        title="Assessment"
        data={props.data}
        selected={props.selected}
      />
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
    </>
  );
}

/**
 * Group is a canvas-only authoring concept (see flattenGroups in store.ts):
 * it's a labeled branch point that visually sits between a parent section
 * and its conditional children, matching the mockup. It never appears in
 * a save payload — on save it's flattened into direct parent->child edges.
 */
export function GroupNode({ id, data, selected }: NodeProps<FlowNodeData>) {
  const parentLabel = useBuilderStore((s) => {
    const incoming = s.edges.find((e) => e.target === id);
    if (!incoming) return null;
    return s.nodes.find((n) => n.id === incoming.source)?.data.label ?? null;
  });

  return (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <div
        style={{
          minWidth: 260,
          borderRadius: 10,
          background: "#faf5ff",
          border: selected ? "1.5px solid #6366f1" : "1.5px solid #d8b4fe",
          boxShadow: selected
            ? "0 0 0 3px rgba(99, 102, 241, 0.15)"
            : "0 1px 2px rgba(15, 23, 42, 0.06)",
          padding: "8px 12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 20,
                height: 20,
                borderRadius: 6,
                background: "#9333ea",
                color: "#fff",
              }}
            >
              <Layers size={12} />
            </span>
            <span style={{ fontSize: 14, fontWeight: 600, color: "#581c87" }}>{data.label}</span>
          </div>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              textTransform: "uppercase",
              color: "#9333ea",
              background: "#f3e8ff",
              borderRadius: 999,
              padding: "2px 8px",
            }}
          >
            Group
          </span>
        </div>
        <div style={{ fontSize: 11.5, color: "#a855f7", marginTop: 2 }}>
          Adaptive based on {parentLabel ?? "previous section"} performance
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
    </>
  );
}

export const nodeTypes = {
  start: StartNode,
  end: EndNode,
  unit: UnitNode,
  assessment: AssessmentNode,
  group: GroupNode,
};

export const NODE_MINIMAP_COLORS: Record<string, string> = {
  start: "#16a34a",
  end: "#334155",
  unit: ACCENT.unit,
  assessment: ACCENT.assessment,
  group: "#9333ea",
};
