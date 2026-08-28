import { beforeEach, describe, expect, it } from "vitest";

import { useBuilderStore } from "./store";

describe("useBuilderStore toPayload", () => {
  beforeEach(() => {
    useBuilderStore.getState().newPath();
  });

  it("produces a payload matching the learning-path schema shape", () => {
    const { addSystemNode, addNodeFromComponent, onConnect, toPayload, setMeta } =
      useBuilderStore.getState();

    setMeta({ name: "My Path" });
    addSystemNode("start", { x: 0, y: 0 });
    addNodeFromComponent(
      {
        id: "cmp-assess-math-1",
        title: "Math Module 1",
        shortDescription: "Diagnostic",
        type: "assessment",
        approximateDurationMinutes: 35,
        metadata: { assessment: { maxScore: 100, passingScore: 50 } },
      },
      { x: 0, y: 150 }
    );

    const { nodes } = useBuilderStore.getState();
    onConnect({ source: nodes[0].id, target: nodes[1].id, sourceHandle: null, targetHandle: null });

    const payload = toPayload();

    expect(payload.name).toBe("My Path");
    expect(payload.status).toBe("draft");
    expect(payload.nodes).toHaveLength(2);
    expect(payload.edges).toHaveLength(1);
    expect(payload.nodes[1].config?.assessment?.passingScore).toBe(50);
    expect(payload.edges[0].conditions).toEqual({ operator: "AND", rules: [] });
  });

  it("adding a rule to an edge is reflected in the payload", () => {
    const { addSystemNode, addNodeFromComponent, onConnect, updateEdgeData, toPayload } =
      useBuilderStore.getState();

    addSystemNode("start", { x: 0, y: 0 });
    addNodeFromComponent(
      {
        id: "cmp-unit-1",
        title: "Unit 1",
        shortDescription: "desc",
        type: "unit",
        approximateDurationMinutes: 20,
      },
      { x: 0, y: 150 }
    );

    const { nodes, edges } = useBuilderStore.getState();
    onConnect({ source: nodes[0].id, target: nodes[1].id, sourceHandle: null, targetHandle: null });

    const edgeId = useBuilderStore.getState().edges[0].id;
    updateEdgeData(edgeId, {
      conditions: {
        operator: "AND",
        rules: [
          {
            id: "rule-1",
            sourceType: "unit",
            sourceNodeId: nodes[1].id,
            metric: "percentage_completion",
            operator: "gte",
            value: 80,
          },
        ],
      },
    });

    const payload = toPayload();
    expect(payload.edges[0].conditions.rules).toHaveLength(1);
    expect(payload.edges[0].conditions.rules[0].metric).toBe("percentage_completion");
    expect(edges).toBeDefined();
  });

  it("flattens a Group node into direct parent->child edges on save", () => {
    const { addNodeFromComponent, addGroupNode, onConnect, updateEdgeData, toPayload } =
      useBuilderStore.getState();

    const assessment = {
      id: "cmp-assess-math-1",
      title: "Math Module 1",
      shortDescription: "Diagnostic",
      type: "assessment" as const,
      approximateDurationMinutes: 35,
      metadata: { assessment: { maxScore: 100, passingScore: 50 } },
    };
    const easyUnit = {
      id: "cmp-unit-easy",
      title: "Math Module 2 - Easy",
      shortDescription: "desc",
      type: "unit" as const,
      approximateDurationMinutes: 30,
    };
    const advancedUnit = {
      id: "cmp-unit-advanced",
      title: "Math Module 2 - Advanced",
      shortDescription: "desc",
      type: "unit" as const,
      approximateDurationMinutes: 30,
    };

    addNodeFromComponent(assessment, { x: 0, y: 0 });
    const parentId = useBuilderStore.getState().nodes[0].id;

    addGroupNode({ x: 0, y: 100 });
    const groupId = useBuilderStore.getState().nodes[1].id;

    addNodeFromComponent(easyUnit, { x: -100, y: 200 });
    addNodeFromComponent(advancedUnit, { x: 100, y: 200 });
    const [easyId, advancedId] = useBuilderStore.getState().nodes.slice(2).map((n) => n.id);

    onConnect({ source: parentId, target: groupId, sourceHandle: null, targetHandle: null });
    onConnect({ source: groupId, target: easyId, sourceHandle: null, targetHandle: null });
    onConnect({ source: groupId, target: advancedId, sourceHandle: null, targetHandle: null });

    const easyEdgeId = useBuilderStore.getState().edges.find((e) => e.target === easyId)!.id;
    updateEdgeData(easyEdgeId, {
      conditions: {
        operator: "AND",
        rules: [
          {
            id: "r1",
            sourceType: "assessment",
            sourceNodeId: groupId, // references the group — should get rewritten to parentId
            metric: "score_range",
            operator: "between",
            range: { min: 0, max: 49, minInclusive: true, maxInclusive: true },
          },
        ],
      },
    });

    const payload = toPayload();

    // The group node itself must never appear in the saved payload.
    expect(payload.nodes.some((n) => (n.type as string) === "group")).toBe(false);
    expect(payload.nodes).toHaveLength(3); // assessment + easy + advanced

    // Its two branches become direct edges from the real parent.
    const easyEdge = payload.edges.find((e) => e.targetNodeId === easyId)!;
    expect(easyEdge.sourceNodeId).toBe(parentId);
    expect(easyEdge.conditions.rules[0].sourceNodeId).toBe(parentId); // rewritten off the group id

    const advancedEdge = payload.edges.find((e) => e.targetNodeId === advancedId)!;
    expect(advancedEdge.sourceNodeId).toBe(parentId);

    expect(payload.edges).toHaveLength(2); // parent->group and group->easy/advanced collapse to 2
  });
});
