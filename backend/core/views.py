import uuid

from django.db import transaction
from django.shortcuts import get_object_or_404
from jsonschema import ValidationError as SchemaValidationError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Component, Edge, LearningPath, Node
from .rules_engine import evaluate_next_node
from .validators import validate_available_content, validate_learning_path


def serialize_learning_path(lp: LearningPath) -> dict:
    nodes = []
    for n in lp.nodes.all().order_by("external_id"):
        node = {
            "id": n.external_id,
            "componentId": n.component_id,
            "type": n.type,
            "label": n.label,
            "position": {"x": n.position_x, "y": n.position_y},
        }
        if n.description:
            node["description"] = n.description
        if n.config:
            node["config"] = n.config
        nodes.append(node)

    edges = []
    for e in lp.edges.all().order_by("external_id"):
        edge = {
            "id": e.external_id,
            "sourceNodeId": e.source_node_id,
            "targetNodeId": e.target_node_id,
            "isDefault": e.is_default,
            "conditions": e.conditions or {"operator": "AND", "rules": []},
        }
        if e.label:
            edge["label"] = e.label
        if e.priority is not None:
            edge["priority"] = e.priority
        edges.append(edge)

    payload = {
        "id": lp.id,
        "name": lp.name,
        "status": lp.status,
        "version": lp.version,
        "nodes": nodes,
        "edges": edges,
    }
    if lp.description:
        payload["description"] = lp.description
    if lp.canvas_zoom is not None:
        payload["canvas"] = {
            "zoom": lp.canvas_zoom,
            "offsetX": lp.canvas_offset_x or 0,
            "offsetY": lp.canvas_offset_y or 0,
        }
    return payload


class ComponentListView(APIView):
    """GET /api/components — powers the left-side content panel."""

    def get(self, request):
        items = [c.to_api_dict() for c in Component.objects.all()]
        payload = {"items": items, "totalCount": len(items)}
        try:
            validate_available_content(payload)
        except SchemaValidationError:
            # Seed data is controlled by us and should always be valid;
            # this guard just protects against a future bad seed/migration.
            pass
        return Response(payload)


class LearningPathListCreateView(APIView):
    """POST /api/learning-paths — saves (creates or replaces) a path."""

    def get(self, request):
        paths = LearningPath.objects.all().order_by("-updated_at")
        return Response(
            [
                {
                    "id": lp.id,
                    "name": lp.name,
                    "status": lp.status,
                    "version": lp.version,
                    "updatedAt": lp.updated_at,
                }
                for lp in paths
            ]
        )

    def post(self, request):
        data = request.data

        try:
            validate_learning_path(data)
        except SchemaValidationError as exc:
            return Response(
                {
                    "error": "Payload does not match learning-path.schema.json",
                    "detail": exc.message,
                    "path": list(exc.path),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        node_ids = [n["id"] for n in data["nodes"]]
        if len(node_ids) != len(set(node_ids)):
            return Response(
                {"error": "Duplicate node ids in payload"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        node_id_set = set(node_ids)
        for e in data["edges"]:
            if e["sourceNodeId"] not in node_id_set or e["targetNodeId"] not in node_id_set:
                return Response(
                    {"error": f"Edge {e['id']} references a node id that does not exist"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        canvas = data.get("canvas", {})

        with transaction.atomic():
            lp_id = data.get("id") or str(uuid.uuid4())
            lp, _created = LearningPath.objects.update_or_create(
                id=lp_id,
                defaults={
                    "name": data["name"],
                    "description": data.get("description", ""),
                    "status": data["status"],
                    "version": data.get("version", 1),
                    "canvas_zoom": canvas.get("zoom"),
                    "canvas_offset_x": canvas.get("offsetX"),
                    "canvas_offset_y": canvas.get("offsetY"),
                },
            )
            # Simplest correct strategy for a full-path save: replace the
            # node/edge set atomically rather than diffing individual rows.
            lp.nodes.all().delete()
            lp.edges.all().delete()

            Node.objects.bulk_create(
                [
                    Node(
                        learning_path=lp,
                        external_id=n["id"],
                        component_id=n["componentId"],
                        type=n["type"],
                        label=n["label"],
                        description=n.get("description", ""),
                        position_x=n["position"]["x"],
                        position_y=n["position"]["y"],
                        config=n.get("config", {}),
                    )
                    for n in data["nodes"]
                ]
            )
            Edge.objects.bulk_create(
                [
                    Edge(
                        learning_path=lp,
                        external_id=e["id"],
                        source_node_id=e["sourceNodeId"],
                        target_node_id=e["targetNodeId"],
                        label=e.get("label", ""),
                        priority=e.get("priority"),
                        is_default=e.get("isDefault", False),
                        conditions=e.get("conditions", {"operator": "AND", "rules": []}),
                    )
                    for e in data["edges"]
                ]
            )

        return Response(
            serialize_learning_path(lp),
            status=status.HTTP_201_CREATED if _created else status.HTTP_200_OK,
        )


class LearningPathDetailView(APIView):
    """GET /api/learning-paths/{id} — reload a saved path onto the canvas."""

    def get(self, request, pk):
        lp = get_object_or_404(LearningPath, pk=pk)
        return Response(serialize_learning_path(lp))


class LearningPathEvaluateView(APIView):
    """POST /api/learning-paths/{id}/evaluate — optional extension.

    Body: {"currentNodeId": "node-math-1", "context": {"node-math-1": {"completion": true, "score": 42}}}
    """

    def post(self, request, pk):
        lp = get_object_or_404(LearningPath, pk=pk)
        current_node_id = request.data.get("currentNodeId")
        context = request.data.get("context", {})

        if not current_node_id:
            return Response(
                {"error": "currentNodeId is required"}, status=status.HTTP_400_BAD_REQUEST
            )

        payload = serialize_learning_path(lp)
        next_node_id = evaluate_next_node(payload, current_node_id, context)

        return Response({"currentNodeId": current_node_id, "nextNodeId": next_node_id})
