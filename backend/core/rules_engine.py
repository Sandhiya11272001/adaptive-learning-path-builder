"""Evaluates progression rules to pick the next node for a learner.

This powers the optional POST /api/learning-paths/{id}/evaluate endpoint.
It is deliberately independent of the Django ORM so it can be unit tested
against plain dicts that match the learning-path schema shape.
"""

from typing import Optional


def _evaluate_rule(rule: dict, context: dict) -> bool:
    node_context = context.get(rule["sourceNodeId"], {})
    metric = rule["metric"]
    operator = rule["operator"]

    if metric not in node_context:
        return False

    actual = node_context[metric]

    if operator == "between":
        rng = rule.get("range", {})
        lo, hi = rng.get("min"), rng.get("max")
        lo_ok = actual >= lo if rng.get("minInclusive", True) else actual > lo
        hi_ok = actual <= hi if rng.get("maxInclusive", True) else actual < hi
        return bool(lo_ok and hi_ok)

    expected = rule.get("value")
    if operator == "eq":
        return actual == expected
    if operator == "ne":
        return actual != expected
    if operator == "gt":
        return actual > expected
    if operator == "gte":
        return actual >= expected
    if operator == "lt":
        return actual < expected
    if operator == "lte":
        return actual <= expected

    return False


def evaluate_edge(edge: dict, context: dict) -> bool:
    conditions = edge.get("conditions") or {"operator": "AND", "rules": []}
    rules = conditions.get("rules", [])
    if not rules:
        # An edge with no rules (e.g. Start -> first node) always matches.
        return True
    results = [_evaluate_rule(rule, context) for rule in rules]
    if conditions.get("operator") == "OR":
        return any(results)
    return all(results)


def evaluate_next_node(
    learning_path: dict, current_node_id: str, context: dict
) -> Optional[str]:
    """Returns the targetNodeId of the winning outgoing edge, or None."""
    outgoing = [
        e for e in learning_path["edges"] if e["sourceNodeId"] == current_node_id
    ]

    matched = [e for e in outgoing if evaluate_edge(e, context)]
    if matched:
        matched.sort(key=lambda e: e.get("priority") if e.get("priority") is not None else 10_000)
        return matched[0]["targetNodeId"]

    default_edges = [e for e in outgoing if e.get("isDefault")]
    if default_edges:
        return default_edges[0]["targetNodeId"]

    return None
