import { Plus, Trash2 } from "lucide-react";

import { useBuilderStore, type FlowEdge } from "../store";
import {
  BOOLEAN_METRICS,
  METRICS_BY_SOURCE_TYPE,
  RANGE_METRICS,
  type Rule,
  type RuleMetric,
  type RuleOperator,
  type RuleSourceType,
} from "../types";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

const sectionHeading = "mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400";

function emptyRule(sourceNodeId: string, sourceType: RuleSourceType): Rule {
  return {
    id: `rule-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
    sourceType,
    sourceNodeId,
    metric: METRICS_BY_SOURCE_TYPE[sourceType][0],
    operator: "eq",
    value: true,
  };
}

const OPERATOR_SYMBOL: Record<RuleOperator, string> = {
  eq: "=",
  ne: "\u2260",
  gt: ">",
  gte: "\u2265",
  lt: "<",
  lte: "\u2264",
  between: "between",
};

function summarizeRule(rule: Rule): string {
  const metricLabel = rule.metric.replace(/_/g, " ");
  if (rule.metric === "score_range" || rule.operator === "between") {
    const min = rule.range?.min ?? 0;
    const max = rule.range?.max ?? 0;
    return `Show if ${metricLabel} is between ${min} and ${max}`;
  }
  if (BOOLEAN_METRICS.includes(rule.metric)) {
    const isTrue = rule.value === true || rule.value === "true";
    return `Show if ${metricLabel} is ${isTrue ? "true" : "false"}`;
  }
  return `Show if ${metricLabel} ${OPERATOR_SYMBOL[rule.operator]} ${rule.value ?? ""}`;
}

function RuleEditor({
  rule,
  onChange,
  onRemove,
}: {
  rule: Rule;
  onChange: (patch: Partial<Rule>) => void;
  onRemove: () => void;
}) {
  const isBoolean = BOOLEAN_METRICS.includes(rule.metric);
  const isRange = RANGE_METRICS.includes(rule.metric);
  const availableMetrics = METRICS_BY_SOURCE_TYPE[rule.sourceType];

  return (
    <div className="mb-2.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Condition
        </span>
        <button onClick={onRemove} className="text-slate-400 hover:text-red-500" title="Remove condition">
          <Trash2 size={13} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <select
          className={inputClass}
          value={rule.sourceType}
          onChange={(e) => {
            const sourceType = e.target.value as RuleSourceType;
            onChange({ sourceType, metric: METRICS_BY_SOURCE_TYPE[sourceType][0] });
          }}
        >
          <option value="assessment">Assessment</option>
          <option value="unit">Unit</option>
        </select>

        <select
          className={inputClass}
          value={rule.metric}
          onChange={(e) => onChange({ metric: e.target.value as RuleMetric })}
        >
          {availableMetrics.map((m) => (
            <option key={m} value={m}>
              {m.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-1.5">
        {!isRange && (
          <select
            className={inputClass}
            value={rule.operator}
            onChange={(e) => onChange({ operator: e.target.value as RuleOperator })}
          >
            {isBoolean ? (
              <>
                <option value="eq">is</option>
                <option value="ne">is not</option>
              </>
            ) : (
              <>
                <option value="eq">equals</option>
                <option value="ne">not equals</option>
                <option value="gt">greater than</option>
                <option value="gte">greater than or equal</option>
                <option value="lt">less than</option>
                <option value="lte">less than or equal</option>
              </>
            )}
          </select>
        )}
        {isRange && <div className={`${inputClass} bg-slate-100 text-slate-500`}>between</div>}
      </div>

      <div className="mt-1.5">
        {isBoolean && (
          <select
            className={inputClass}
            value={String(rule.value ?? true)}
            onChange={(e) => onChange({ value: e.target.value === "true" })}
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        )}

        {!isBoolean && !isRange && (
          <input
            type="number"
            className={inputClass}
            value={typeof rule.value === "number" ? rule.value : 0}
            onChange={(e) => onChange({ value: Number(e.target.value) })}
          />
        )}

        {isRange && (
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              placeholder="Min"
              className={inputClass}
              value={rule.range?.min ?? 0}
              onChange={(e) =>
                onChange({
                  range: {
                    min: Number(e.target.value),
                    max: rule.range?.max ?? 100,
                    minInclusive: rule.range?.minInclusive ?? true,
                    maxInclusive: rule.range?.maxInclusive ?? true,
                  },
                })
              }
            />
            <input
              type="number"
              placeholder="Max"
              className={inputClass}
              value={rule.range?.max ?? 100}
              onChange={(e) =>
                onChange({
                  range: {
                    min: rule.range?.min ?? 0,
                    max: Number(e.target.value),
                    minInclusive: rule.range?.minInclusive ?? true,
                    maxInclusive: rule.range?.maxInclusive ?? true,
                  },
                })
              }
            />
          </div>
        )}
      </div>

      <p className="mt-2 rounded bg-white px-2 py-1 text-[11px] text-slate-500">
        {summarizeRule(rule)}
      </p>
    </div>
  );
}

/** Shared block: renders + edits the Assignment Conditions of a given edge.
 * Used both inline under a selected content node (bound to its one incoming
 * edge, mirroring the mockup) and when an edge itself is selected. */
function AssignmentConditionsBlock({ edge }: { edge: FlowEdge }) {
  const updateEdgeData = useBuilderStore((s) => s.updateEdgeData);
  const updateEdgeMeta = useBuilderStore((s) => s.updateEdgeMeta);
  const sourceNode = useBuilderStore((s) => s.nodes.find((n) => n.id === edge.source));

  const conditions = edge.data?.conditions ?? { operator: "AND", rules: [] };
  const defaultSourceType: RuleSourceType = sourceNode?.type === "unit" ? "unit" : "assessment";
  const setRules = (rules: Rule[]) => updateEdgeData(edge.id, { conditions: { ...conditions, rules } });

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className={sectionHeading + " mb-0"}>Assignment Conditions</p>
        <button
          className="flex items-center gap-1 rounded-md border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
          onClick={() => setRules([...conditions.rules, emptyRule(edge.source, defaultSourceType)])}
        >
          <Plus size={13} />
          Add
        </button>
      </div>
      <p className="mb-2 text-[11px] text-slate-400">
        Define when this section should be shown to learners
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <Field label="Priority">
          <input
            type="number"
            min={1}
            className={inputClass}
            value={edge.data?.priority ?? 1}
            onChange={(e) => updateEdgeMeta(edge.id, { priority: Number(e.target.value) })}
          />
        </Field>
        <Field label="Match">
          <select
            className={inputClass}
            value={conditions.operator}
            onChange={(e) =>
              updateEdgeData(edge.id, {
                conditions: { ...conditions, operator: e.target.value as "AND" | "OR" },
              })
            }
          >
            <option value="AND">All (AND)</option>
            <option value="OR">Any (OR)</option>
          </select>
        </Field>
      </div>

      {conditions.rules.length === 0 && (
        <p className="mb-2 rounded-md border border-dashed border-slate-200 p-2 text-[11px] text-slate-400">
          No conditions — this route is always available.
        </p>
      )}

      {conditions.rules.map((rule, idx) => (
        <RuleEditor
          key={rule.id}
          rule={rule}
          onChange={(patch) => {
            const updated = [...conditions.rules];
            updated[idx] = { ...rule, ...patch };
            setRules(updated);
          }}
          onRemove={() => setRules(conditions.rules.filter((_, i) => i !== idx))}
        />
      ))}
    </div>
  );
}

function NodeProperties({ nodeId }: { nodeId: string }) {
  const node = useBuilderStore((s) => s.nodes.find((n) => n.id === nodeId));
  const incomingEdge = useBuilderStore((s) => s.edges.find((e) => e.target === nodeId));
  const parentNode = useBuilderStore((s) => s.nodes.find((n) => n.id === incomingEdge?.source));
  const updateNodeData = useBuilderStore((s) => s.updateNodeData);
  const updateNodeType = useBuilderStore((s) => s.updateNodeType);
  const deleteSelected = useBuilderStore((s) => s.deleteSelected);

  if (!node) return null;
  const isContentNode = node.type === "unit" || node.type === "assessment";
  const isGroup = node.type === "group";
  const isCustomSection = node.data.componentId.startsWith("custom-section-");

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Properties</h3>
          <p className="text-xs capitalize text-slate-400">{isGroup ? "Group" : node.type}</p>
        </div>
        <button
          onClick={deleteSelected}
          className="rounded-md p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
          title="Delete node"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <Field label="Label">
        <input
          className={inputClass}
          value={node.data.label}
          onChange={(e) => updateNodeData(nodeId, { label: e.target.value })}
        />
      </Field>

      {isCustomSection && (
        <Field label="Content type">
          <select
            className={inputClass}
            value={node.type}
            onChange={(e) => updateNodeType(nodeId, e.target.value as "unit" | "assessment")}
          >
            <option value="unit">Unit</option>
            <option value="assessment">Assessment</option>
          </select>
        </Field>
      )}

      {isContentNode && (
        <Field label="Description">
          <textarea
            className={inputClass}
            rows={3}
            value={node.data.description ?? ""}
            onChange={(e) => updateNodeData(nodeId, { description: e.target.value })}
          />
        </Field>
      )}

      {isContentNode && (
        <>
          <p className={sectionHeading}>Section Details</p>
          <div className="mb-1 grid grid-cols-2 gap-2">
            <Field label="Questions">
              <input
                type="number"
                min={0}
                className={inputClass}
                value={node.data.questions ?? 0}
                onChange={(e) => updateNodeData(nodeId, { questions: Number(e.target.value) })}
              />
            </Field>
            <Field label="Duration (min)">
              <input
                type="number"
                min={0}
                max={600}
                className={inputClass}
                value={node.data.config?.approximateDurationMinutes ?? 0}
                onChange={(e) =>
                  updateNodeData(nodeId, {
                    config: {
                      ...node.data.config,
                      approximateDurationMinutes: Number(e.target.value),
                    },
                  })
                }
              />
            </Field>
          </div>

          <Field label="Difficulty">
            <select
              className={inputClass}
              value={node.data.difficulty ?? ""}
              onChange={(e) => updateNodeData(nodeId, { difficulty: e.target.value })}
            >
              <option value="">Select difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </Field>
          <p className="-mt-2 mb-3 text-[10.5px] italic text-slate-400">
            Questions and Difficulty are authoring notes only — the saved schema doesn't have
            fields for them, so they aren't sent to the API.
          </p>

          {node.type === "assessment" && (
            <div className="mb-1 grid grid-cols-2 gap-2">
              <Field label="Max score">
                <input
                  type="number"
                  className={inputClass}
                  value={node.data.config?.assessment?.maxScore ?? 100}
                  onChange={(e) =>
                    updateNodeData(nodeId, {
                      config: {
                        ...node.data.config,
                        assessment: {
                          maxScore: Number(e.target.value),
                          passingScore: node.data.config?.assessment?.passingScore ?? 0,
                        },
                      },
                    })
                  }
                />
              </Field>
              <Field label="Passing score">
                <input
                  type="number"
                  className={inputClass}
                  value={node.data.config?.assessment?.passingScore ?? 0}
                  onChange={(e) =>
                    updateNodeData(nodeId, {
                      config: {
                        ...node.data.config,
                        assessment: {
                          maxScore: node.data.config?.assessment?.maxScore ?? 100,
                          passingScore: Number(e.target.value),
                        },
                      },
                    })
                  }
                />
              </Field>
            </div>
          )}
        </>
      )}

      {isContentNode && parentNode && (
        <Field label="Parent Group">
          <div className={`${inputClass} bg-slate-50 text-slate-500`}>{parentNode.data.label}</div>
        </Field>
      )}

      {isContentNode && incomingEdge && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <AssignmentConditionsBlock edge={incomingEdge} />
        </div>
      )}

      {isContentNode && !incomingEdge && (
        <p className="mt-2 rounded-md border border-dashed border-slate-200 p-2 text-[11px] text-slate-400">
          Connect a section into this node to define Assignment Conditions.
        </p>
      )}

      {isContentNode && (
        <p className="mt-3 text-[11px] text-slate-400">
          Component: <code>{node.data.componentId}</code>
        </p>
      )}
    </div>
  );
}

function EdgeProperties({ edgeId }: { edgeId: string }) {
  const edge = useBuilderStore((s) => s.edges.find((e) => e.id === edgeId));
  const updateEdgeMeta = useBuilderStore((s) => s.updateEdgeMeta);
  const deleteSelected = useBuilderStore((s) => s.deleteSelected);
  const sourceNode = useBuilderStore((s) => s.nodes.find((n) => n.id === edge?.source));
  const targetNode = useBuilderStore((s) => s.nodes.find((n) => n.id === edge?.target));

  if (!edge) return null;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Properties</h3>
          <p className="text-xs text-slate-400">Connection</p>
        </div>
        <button
          onClick={deleteSelected}
          className="rounded-md p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600"
          title="Delete connection"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <p className="mb-4 text-xs text-slate-400">
        {sourceNode?.data.label ?? edge.source} <span className="mx-1">&rarr;</span>{" "}
        {targetNode?.data.label ?? edge.target}
      </p>

      <Field label="Label">
        <input
          className={inputClass}
          value={typeof edge.label === "string" ? edge.label : ""}
          onChange={(e) => updateEdgeMeta(edgeId, { label: e.target.value })}
        />
      </Field>

      <div className="mb-4">
        <Field label="Default path">
          <select
            className={inputClass}
            value={String(edge.data?.isDefault ?? false)}
            onChange={(e) => updateEdgeMeta(edgeId, { isDefault: e.target.value === "true" })}
          >
            <option value="false">No</option>
            <option value="true">Yes</option>
          </select>
        </Field>
      </div>

      <AssignmentConditionsBlock edge={edge} />
    </div>
  );
}

export function PropertiesPanel() {
  const selected = useBuilderStore((s) => s.selected);

  return (
    <aside className="h-full w-80 overflow-y-auto border-l border-slate-200 bg-white p-4">
      {!selected && (
        <div className="text-sm text-slate-400">
          Select a node or connection to edit its properties.
        </div>
      )}
      {selected?.kind === "node" && <NodeProperties nodeId={selected.id} />}
      {selected?.kind === "edge" && <EdgeProperties edgeId={selected.id} />}
    </aside>
  );
}
