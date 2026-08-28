// Types below intentionally mirror available-content.schema.json and
// learning-path.schema.json field-for-field so the frontend/backend never
// drift from the documented API contract.

export type ContentType = "unit" | "assessment";

export interface ComponentItem {
  id: string;
  title: string;
  shortDescription: string;
  type: ContentType;
  approximateDurationMinutes: number;
  metadata?: {
    assessment?: { maxScore: number; passingScore: number };
    unit?: { recommendedMinutes?: number };
  };
}

export interface AvailableContentResponse {
  items: ComponentItem[];
  totalCount: number;
}

export type NodeType = "start" | "unit" | "assessment" | "end";

export interface NodeConfig {
  approximateDurationMinutes?: number;
  assessment?: { maxScore: number; passingScore: number };
}

export interface LPNode {
  id: string;
  componentId: string;
  type: NodeType;
  label: string;
  description?: string;
  position: { x: number; y: number };
  config?: NodeConfig;
}

export type RuleSourceType = "assessment" | "unit";

export type RuleMetric =
  | "completion"
  | "passed"
  | "score"
  | "score_range"
  | "time_spent_minutes"
  | "percentage_completion";

export type RuleOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "between";

export interface RuleRange {
  min: number;
  max: number;
  minInclusive?: boolean;
  maxInclusive?: boolean;
}

export interface Rule {
  id: string;
  sourceType: RuleSourceType;
  sourceNodeId: string;
  metric: RuleMetric;
  operator: RuleOperator;
  value?: boolean | number | string;
  range?: RuleRange;
}

export interface RuleConditions {
  operator: "AND" | "OR";
  rules: Rule[];
}

export interface LPEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  label?: string;
  priority?: number;
  isDefault?: boolean;
  conditions: RuleConditions;
}

export type LearningPathStatus = "draft" | "published";

export interface LearningPathPayload {
  id?: string;
  name: string;
  description?: string;
  status: LearningPathStatus;
  version?: number;
  canvas?: { zoom: number; offsetX: number; offsetY: number };
  nodes: LPNode[];
  edges: LPEdge[];
}

// Metrics allowed per source type, used to drive the properties panel UI.
export const METRICS_BY_SOURCE_TYPE: Record<RuleSourceType, RuleMetric[]> = {
  assessment: ["completion", "passed", "score", "score_range"],
  unit: ["completion", "time_spent_minutes", "percentage_completion"],
};

export const BOOLEAN_METRICS: RuleMetric[] = ["completion", "passed"];
export const NUMERIC_METRICS: RuleMetric[] = [
  "score",
  "time_spent_minutes",
  "percentage_completion",
];
export const RANGE_METRICS: RuleMetric[] = ["score_range"];
