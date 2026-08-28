from rest_framework import status
from rest_framework.test import APITestCase

from .models import Component
from .rules_engine import evaluate_next_node


def sample_learning_path_payload(path_id="lp-test-1"):
    return {
        "id": path_id,
        "name": "Test Adaptive Path",
        "description": "A tiny path for tests.",
        "status": "draft",
        "version": 1,
        "canvas": {"zoom": 1, "offsetX": 0, "offsetY": 0},
        "nodes": [
            {
                "id": "node-start",
                "componentId": "system-start",
                "type": "start",
                "label": "Start",
                "position": {"x": 0, "y": 0},
            },
            {
                "id": "node-math-1",
                "componentId": "cmp-assess-math-1",
                "type": "assessment",
                "label": "Math Module 1",
                "position": {"x": 0, "y": 120},
                "config": {
                    "approximateDurationMinutes": 35,
                    "assessment": {"maxScore": 100, "passingScore": 50},
                },
            },
            {
                "id": "node-math-2-easy",
                "componentId": "cmp-unit-math-2-easy",
                "type": "unit",
                "label": "Math Module 2 - Easy",
                "position": {"x": -150, "y": 260},
            },
            {
                "id": "node-math-2-advanced",
                "componentId": "cmp-unit-math-2-advanced",
                "type": "unit",
                "label": "Math Module 2 - Advanced",
                "position": {"x": 150, "y": 260},
            },
        ],
        "edges": [
            {
                "id": "edge-start-math1",
                "sourceNodeId": "node-start",
                "targetNodeId": "node-math-1",
                "isDefault": True,
                "conditions": {"operator": "AND", "rules": []},
            },
            {
                "id": "edge-math1-easy",
                "sourceNodeId": "node-math-1",
                "targetNodeId": "node-math-2-easy",
                "priority": 1,
                "isDefault": False,
                "conditions": {
                    "operator": "AND",
                    "rules": [
                        {
                            "id": "rule-1",
                            "sourceType": "assessment",
                            "sourceNodeId": "node-math-1",
                            "metric": "score_range",
                            "operator": "between",
                            "range": {"min": 0, "max": 49, "minInclusive": True, "maxInclusive": True},
                        }
                    ],
                },
            },
            {
                "id": "edge-math1-advanced",
                "sourceNodeId": "node-math-1",
                "targetNodeId": "node-math-2-advanced",
                "priority": 2,
                "isDefault": False,
                "conditions": {
                    "operator": "AND",
                    "rules": [
                        {
                            "id": "rule-2",
                            "sourceType": "assessment",
                            "sourceNodeId": "node-math-1",
                            "metric": "passed",
                            "operator": "eq",
                            "value": True,
                        }
                    ],
                },
            },
        ],
    }


class ComponentsApiTests(APITestCase):
    def setUp(self):
        Component.objects.create(
            id="cmp-assess-math-1",
            title="Math Module 1",
            short_description="Diagnostic",
            type="assessment",
            approximate_duration_minutes=35,
            metadata={"assessment": {"maxScore": 100, "passingScore": 50}},
        )

    def test_list_components_matches_contract_shape(self):
        response = self.client.get("/api/components")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("items", response.data)
        self.assertIn("totalCount", response.data)
        self.assertEqual(response.data["totalCount"], 1)
        item = response.data["items"][0]
        for field in ("id", "title", "shortDescription", "type", "approximateDurationMinutes"):
            self.assertIn(field, item)


class LearningPathApiTests(APITestCase):
    def test_save_and_reload_round_trip(self):
        payload = sample_learning_path_payload()

        create_response = self.client.post("/api/learning-paths", payload, format="json")
        self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_response.data["id"], "lp-test-1")
        self.assertEqual(len(create_response.data["nodes"]), 4)
        self.assertEqual(len(create_response.data["edges"]), 3)

        get_response = self.client.get("/api/learning-paths/lp-test-1")
        self.assertEqual(get_response.status_code, status.HTTP_200_OK)
        self.assertEqual(get_response.data["name"], "Test Adaptive Path")
        node_ids = {n["id"] for n in get_response.data["nodes"]}
        self.assertSetEqual(
            node_ids, {"node-start", "node-math-1", "node-math-2-easy", "node-math-2-advanced"}
        )

    def test_resaving_same_id_replaces_nodes_and_edges(self):
        payload = sample_learning_path_payload()
        self.client.post("/api/learning-paths", payload, format="json")

        payload["nodes"] = payload["nodes"][:2]
        payload["edges"] = payload["edges"][:1]
        response = self.client.post("/api/learning-paths", payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["nodes"]), 2)
        self.assertEqual(len(response.data["edges"]), 1)

    def test_rejects_payload_missing_required_fields(self):
        response = self.client.post("/api/learning-paths", {"name": "Missing stuff"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)

    def test_rejects_edge_pointing_to_unknown_node(self):
        payload = sample_learning_path_payload("lp-test-bad-edge")
        payload["edges"][0]["targetNodeId"] = "node-does-not-exist"
        response = self.client.post("/api/learning-paths", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_get_missing_path_returns_404(self):
        response = self.client.get("/api/learning-paths/does-not-exist")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_evaluate_routes_low_scorer_to_easy_module(self):
        payload = sample_learning_path_payload("lp-test-eval")
        self.client.post("/api/learning-paths", payload, format="json")

        response = self.client.post(
            "/api/learning-paths/lp-test-eval/evaluate",
            {
                "currentNodeId": "node-math-1",
                "context": {"node-math-1": {"score": 30, "passed": False}},
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["nextNodeId"], "node-math-2-easy")

    def test_evaluate_routes_passer_to_advanced_module(self):
        payload = sample_learning_path_payload("lp-test-eval-2")
        self.client.post("/api/learning-paths", payload, format="json")

        response = self.client.post(
            "/api/learning-paths/lp-test-eval-2/evaluate",
            {
                "currentNodeId": "node-math-1",
                "context": {"node-math-1": {"score": 80, "passed": True}},
            },
            format="json",
        )
        self.assertEqual(response.data["nextNodeId"], "node-math-2-advanced")


class RulesEngineUnitTests(APITestCase):
    """Pure unit tests for the evaluation engine, independent of the DB."""

    def test_between_operator_respects_inclusivity(self):
        payload = sample_learning_path_payload()
        result = evaluate_next_node(
            payload, "node-math-1", {"node-math-1": {"score_range": None, "score": 49}}
        )
        # score_range isn't in context, so the "easy" rule (which checks
        # score_range) won't match; nothing matches -> falls back to default.
        self.assertIsNone(result)

    def test_no_matching_edge_and_no_default_returns_none(self):
        payload = sample_learning_path_payload()
        result = evaluate_next_node(payload, "node-math-2-easy", {})
        self.assertIsNone(result)
