// The provided mockup shows branch points as an explicit "Group" node
// (e.g. "Math Module 2" grouping "Easy" / "Advanced"). learning-path.schema.json
// has no such concept — nodes are flat (start/unit/assessment/end) and
// branching is expressed purely through conditional edges. Rather than
// inventing a fake node type that would fail schema validation on save,
// we *derive* the group visualization from the real graph at render time.
// Nothing here is persisted; it's purely a layout/rendering concern.

import type { FlowEdge, FlowNode } from "../store";

export interface BranchGroup {
  id: string;
  sourceNodeId: string;
  label: string;
  subtitle: string;
  childNodeIds: string[];
  position: { x: number; y: number };
}

/** Longest common leading substring across labels, trimmed of trailing
 * separators, e.g. ["Math Module 2 - Easy", "Math Module 2 - Advanced"]
 * -> "Math Module 2". Falls back to "Group" if there's no useful overlap. */
export function commonLabelPrefix(labels: string[]): string {
  if (labels.length === 0) return "Group";
  let prefix = labels[0];
  for (const label of labels.slice(1)) {
    let i = 0;
    while (i < prefix.length && i < label.length && prefix[i] === label[i]) i++;
    prefix = prefix.slice(0, i);
  }
  const trimmed = prefix.replace(/[\s\-–—:|]+$/, "").trim();
  return trimmed.length >= 3 ? trimmed : "Group";
}

/** Finds every node that fans out into 2+ outgoing edges and synthesizes a
 * visual "Group" node positioned between it and its branch children. */
export function computeBranchGroups(nodes: FlowNode[], edges: FlowEdge[]): BranchGroup[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outgoingByeSource = new Map<string, FlowEdge[]>();
  for (const e of edges) {
    const list = outgoingByeSource.get(e.source) ?? [];
    list.push(e);
    outgoingByeSource.set(e.source, list);
  }

  const groups: BranchGroup[] = [];
  for (const [sourceId, outEdges] of outgoingByeSource) {
    const targetIds = [...new Set(outEdges.map((e) => e.target))];
    if (targetIds.length < 2) continue;

    const sourceNode = byId.get(sourceId);
    const children = targetIds.map((id) => byId.get(id)).filter((n): n is FlowNode => !!n);
    if (!sourceNode || children.length < 2) continue;

    const avgChildX = children.reduce((sum, c) => sum + c.position.x, 0) / children.length;
    const minChildY = Math.min(...children.map((c) => c.position.y));

    groups.push({
      id: `group-virtual-${sourceId}`,
      sourceNodeId: sourceId,
      label: commonLabelPrefix(children.map((c) => c.data.label)),
      subtitle: `Adaptive based on ${sourceNode.data.label} performance`,
      childNodeIds: targetIds,
      position: {
        x: avgChildX,
        y: (sourceNode.position.y + minChildY) / 2,
      },
    });
  }
  return groups;
}

/** For a given node, returns the label of the Group it visually belongs to
 * (i.e. its source node is a branch point), or null if it's not part of one. */
export function getParentGroupLabel(
  nodeId: string,
  groups: BranchGroup[]
): { groupLabel: string; sourceLabel: string } | null {
  const group = groups.find((g) => g.childNodeIds.includes(nodeId));
  if (!group) return null;
  return { groupLabel: group.label, sourceLabel: group.subtitle.replace(/^Adaptive based on /, "").replace(/ performance$/, "") };
}
