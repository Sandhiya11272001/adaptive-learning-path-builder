import {
  addEdge as rfAddEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "reactflow";
import { create } from "zustand";

import { getComponents, getLearningPath, saveLearningPath } from "./api";
import type {
  ComponentItem,
  LearningPathPayload,
  LearningPathStatus,
  LPEdge,
  LPNode,
  NodeConfig,
  NodeType,
  RuleConditions,
} from "./types";

// CanvasNodeType extends the schema's NodeType with "group", which is a
// canvas-only authoring convenience (see flattenGroups below) — it never
// appears in a saved payload.
export type CanvasNodeType = NodeType | "group";

export interface FlowNodeData {
  componentId: string;
  label: string;
  description?: string;
  config?: NodeConfig;
  // Local-only display fields with no equivalent in the schema (which
  // forbids additional properties on config). Never sent to the API.
  questions?: number;
  difficulty?: string;
}

export interface FlowEdgeData {
  conditions: RuleConditions;
  priority?: number;
  isDefault?: boolean;
  /** True for edges flowing out of a Group node — styled as dashed. */
  fromGroup?: boolean;
}

export type FlowNode = Node<FlowNodeData>;
export type FlowEdge = Edge<FlowEdgeData>;

type Selection = { kind: "node" | "edge"; id: string } | null;

let localIdCounter = 0;
function nextLocalId(prefix: string) {
  localIdCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${localIdCounter}`;
}

function defaultConditions(): RuleConditions {
  return { operator: "AND", rules: [] };
}

/**
 * Group nodes are a canvas-only concept: a labeled branch point with one
 * parent and N children. They don't exist in learning-path.schema.json, so
 * before building the save payload we flatten each group away, rewiring
 * its parent directly to each child and carrying the child edges'
 * conditions over (rewriting any rule that referenced the group's id to
 * reference the real parent node instead). The result is structurally
 * identical to the example payload in the assessment brief, where an
 * assessment node connects straight to its Easy/Advanced children.
 */
function flattenGroups(
  nodes: FlowNode[],
  edges: FlowEdge[]
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const groupIds = new Set(nodes.filter((n) => n.type === "group").map((n) => n.id));
  if (groupIds.size === 0) return { nodes, edges };

  const edgesToRemove = new Set<string>();
  const synthesized: FlowEdge[] = [];

  groupIds.forEach((groupId) => {
    const incoming = edges.filter((e) => e.target === groupId);
    const outgoing = edges.filter((e) => e.source === groupId);
    const parentId = incoming[0]?.source;

    incoming.forEach((e) => edgesToRemove.add(e.id));

    outgoing.forEach((e) => {
      edgesToRemove.add(e.id);
      if (!parentId) return; // orphan group (no parent) — its branches are dropped

      const conditions = e.data?.conditions ?? defaultConditions();
      const rules = conditions.rules.map((r) =>
        r.sourceNodeId === groupId ? { ...r, sourceNodeId: parentId } : r
      );

      synthesized.push({
        ...e,
        source: parentId,
        data: { ...(e.data as FlowEdgeData), conditions: { ...conditions, rules } },
      });
    });
  });

  return {
    nodes: nodes.filter((n) => !groupIds.has(n.id)),
    edges: [...edges.filter((e) => !edgesToRemove.has(e.id)), ...synthesized],
  };
}

interface BuilderState {
  components: ComponentItem[];
  componentsLoading: boolean;
  componentsError: string | null;

  pathId?: string;
  name: string;
  description: string;
  status: LearningPathStatus;
  version: number;

  nodes: FlowNode[];
  edges: FlowEdge[];
  selected: Selection;
  previewMode: boolean;

  isSaving: boolean;
  isLoading: boolean;
  lastError: string | null;
  lastSavedAt: number | null;

  loadComponents: () => Promise<void>;

  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;

  addNodeFromComponent: (component: ComponentItem, position: { x: number; y: number }) => void;
  addSystemNode: (type: "start" | "end", position: { x: number; y: number }) => void;
  addSectionNode: (position: { x: number; y: number }) => void;
  addGroupNode: (position: { x: number; y: number }) => void;

  select: (selection: Selection) => void;
  updateNodeData: (id: string, patch: Partial<FlowNodeData>) => void;
  updateNodeType: (id: string, type: "unit" | "assessment") => void;
  updateEdgeData: (id: string, patch: Partial<FlowEdgeData>) => void;
  updateEdgeMeta: (id: string, patch: { label?: string; priority?: number; isDefault?: boolean }) => void;
  deleteSelected: () => void;

  setMeta: (patch: Partial<Pick<BuilderState, "name" | "description">>) => void;
  setPreviewMode: (preview: boolean) => void;

  incomingEdgeId: (nodeId: string) => string | undefined;

  toPayload: (status?: LearningPathStatus) => LearningPathPayload;
  loadPath: (id: string) => Promise<void>;
  savePath: (status?: LearningPathStatus) => Promise<void>;
  newPath: () => void;
}

function lpNodeToFlowNode(n: LPNode): FlowNode {
  return {
    id: n.id,
    type: n.type,
    position: n.position,
    data: {
      componentId: n.componentId,
      label: n.label,
      description: n.description,
      config: n.config,
    },
  };
}

function lpEdgeToFlowEdge(e: LPEdge): FlowEdge {
  return {
    id: e.id,
    source: e.sourceNodeId,
    target: e.targetNodeId,
    label: e.label,
    data: {
      conditions: e.conditions ?? defaultConditions(),
      priority: e.priority,
      isDefault: e.isDefault,
    },
  };
}

export const useBuilderStore = create<BuilderState>((set, get) => ({
  components: [],
  componentsLoading: false,
  componentsError: null,

  pathId: undefined,
  name: "Adaptive Learning Path Builder",
  description: "",
  status: "draft",
  version: 1,

  nodes: [],
  edges: [],
  selected: null,
  previewMode: false,

  isSaving: false,
  isLoading: false,
  lastError: null,
  lastSavedAt: null,

  loadComponents: async () => {
    set({ componentsLoading: true, componentsError: null });
    try {
      const res = await getComponents();
      set({ components: res.items, componentsLoading: false });
    } catch (err) {
      set({
        componentsLoading: false,
        componentsError: err instanceof Error ? err.message : "Failed to load components",
      });
    }
  },

  onNodesChange: (changes) => {
    set({ nodes: applyNodeChanges(changes, get().nodes) });
  },

  onEdgesChange: (changes) => {
    set({ edges: applyEdgeChanges(changes, get().edges) });
  },

  onConnect: (connection) => {
    if (!connection.source || !connection.target) return;
    const sourceIsGroup = get().nodes.find((n) => n.id === connection.source)?.type === "group";
    const newEdge: FlowEdge = {
      id: nextLocalId("edge"),
      source: connection.source,
      target: connection.target,
      data: { conditions: defaultConditions(), isDefault: false, fromGroup: sourceIsGroup },
      style: sourceIsGroup ? { strokeDasharray: "4 3" } : undefined,
    };
    set({ edges: rfAddEdge(newEdge, get().edges) });
  },

  addNodeFromComponent: (component, position) => {
    const type: NodeType = component.type;
    const node: FlowNode = {
      id: nextLocalId("node"),
      type,
      position,
      data: {
        componentId: component.id,
        label: component.title,
        description: component.shortDescription,
        config: {
          approximateDurationMinutes: component.approximateDurationMinutes,
          ...(component.type === "assessment" && component.metadata?.assessment
            ? { assessment: component.metadata.assessment }
            : {}),
        },
      },
    };
    set({ nodes: [...get().nodes, node] });
  },

  addSystemNode: (type, position) => {
    const node: FlowNode = {
      id: nextLocalId("node"),
      type,
      position,
      data: {
        componentId: type === "start" ? "system-start" : "system-end",
        label: type === "start" ? "Start" : "Complete",
      },
    };
    set({ nodes: [...get().nodes, node] });
  },

  addSectionNode: (position) => {
    const node: FlowNode = {
      id: nextLocalId("node"),
      type: "unit",
      position,
      data: {
        componentId: `custom-section-${nextLocalId("cmp")}`,
        label: "New Section",
        description: "",
        config: { approximateDurationMinutes: 30 },
      },
    };
    set({ nodes: [...get().nodes, node] });
  },

  addGroupNode: (position) => {
    const node: FlowNode = {
      id: nextLocalId("node"),
      type: "group",
      position,
      data: { componentId: "canvas-group", label: "Group" },
    };
    set({ nodes: [...get().nodes, node] });
  },

  select: (selection) => set({ selected: selection }),

  updateNodeData: (id, patch) => {
    set({
      nodes: get().nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...patch } } : n
      ),
    });
  },

  updateNodeType: (id, type) => {
    set({
      nodes: get().nodes.map((n) => {
        if (n.id !== id) return n;
        const config: NodeConfig = { ...n.data.config };
        if (type === "assessment" && !config.assessment) {
          config.assessment = { maxScore: 100, passingScore: 50 };
        }
        if (type === "unit") {
          delete config.assessment;
        }
        return { ...n, type, data: { ...n.data, config } };
      }),
    });
  },

  updateEdgeData: (id, patch) => {
    set({
      edges: get().edges.map((e) =>
        e.id === id ? { ...e, data: { ...(e.data as FlowEdgeData), ...patch } } : e
      ),
    });
  },

  updateEdgeMeta: (id, patch) => {
    set({
      edges: get().edges.map((e) => {
        if (e.id !== id) return e;
        const next: FlowEdge = { ...e };
        if (patch.label !== undefined) next.label = patch.label;
        if (patch.priority !== undefined || patch.isDefault !== undefined) {
          next.data = {
            ...(e.data as FlowEdgeData),
            ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
            ...(patch.isDefault !== undefined ? { isDefault: patch.isDefault } : {}),
          };
        }
        return next;
      }),
    });
  },

  deleteSelected: () => {
    const { selected, nodes, edges } = get();
    if (!selected) return;
    if (selected.kind === "node") {
      set({
        nodes: nodes.filter((n) => n.id !== selected.id),
        edges: edges.filter((e) => e.source !== selected.id && e.target !== selected.id),
        selected: null,
      });
    } else {
      set({ edges: edges.filter((e) => e.id !== selected.id), selected: null });
    }
  },

  setMeta: (patch) => set(patch),
  setPreviewMode: (preview) => set({ previewMode: preview, selected: preview ? null : get().selected }),

  incomingEdgeId: (nodeId) => get().edges.find((e) => e.target === nodeId)?.id,

  toPayload: (statusOverride) => {
    const s = get();
    const { nodes: flatNodes, edges: flatEdges } = flattenGroups(s.nodes, s.edges);

    const nodes: LPNode[] = flatNodes.map((n) => ({
      id: n.id,
      componentId: n.data.componentId,
      type: n.type as NodeType,
      label: n.data.label,
      ...(n.data.description ? { description: n.data.description } : {}),
      position: { x: n.position.x, y: n.position.y },
      ...(n.data.config && Object.keys(n.data.config).length > 0
        ? { config: n.data.config }
        : {}),
    }));

    const edges: LPEdge[] = flatEdges.map((e) => ({
      id: e.id,
      sourceNodeId: e.source,
      targetNodeId: e.target,
      ...(e.label ? { label: String(e.label) } : {}),
      ...(e.data?.priority !== undefined ? { priority: e.data.priority } : {}),
      isDefault: e.data?.isDefault ?? false,
      conditions: e.data?.conditions ?? defaultConditions(),
    }));

    return {
      ...(s.pathId ? { id: s.pathId } : {}),
      name: s.name,
      ...(s.description ? { description: s.description } : {}),
      status: statusOverride ?? s.status,
      version: s.version,
      nodes,
      edges,
    };
  },

  loadPath: async (id) => {
    set({ isLoading: true, lastError: null });
    try {
      const payload = await getLearningPath(id);
      set({
        pathId: payload.id,
        name: payload.name,
        description: payload.description ?? "",
        status: payload.status,
        version: payload.version ?? 1,
        nodes: payload.nodes.map(lpNodeToFlowNode),
        edges: payload.edges.map(lpEdgeToFlowEdge),
        selected: null,
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        lastError: err instanceof Error ? err.message : "Failed to load learning path",
      });
    }
  },

  savePath: async (statusOverride) => {
    set({ isSaving: true, lastError: null });
    try {
      const payload = get().toPayload(statusOverride);
      const saved = await saveLearningPath(payload);
      set({
        pathId: saved.id,
        status: saved.status,
        version: saved.version ?? get().version,
        isSaving: false,
        lastSavedAt: Date.now(),
      });
    } catch (err) {
      set({
        isSaving: false,
        lastError: err instanceof Error ? err.message : "Failed to save learning path",
      });
    }
  },

  newPath: () => {
    set({
      pathId: undefined,
      name: "Adaptive Learning Path Builder",
      description: "",
      status: "draft",
      version: 1,
      nodes: [],
      edges: [],
      selected: null,
      lastError: null,
      lastSavedAt: null,
    });
  },
}));
