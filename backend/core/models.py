import uuid

from django.db import models


class Component(models.Model):
    """A piece of draggable content shown in the left panel of the builder.

    Mirrors the `component` definition in available-content.schema.json.
    """

    TYPE_CHOICES = [
        ("unit", "unit"),
        ("assessment", "assessment"),
    ]

    id = models.CharField(primary_key=True, max_length=100)
    title = models.CharField(max_length=150)
    short_description = models.CharField(max_length=280)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    approximate_duration_minutes = models.PositiveIntegerField()
    # Holds either {"assessment": {"maxScore": .., "passingScore": ..}}
    # or {"unit": {"recommendedMinutes": ..}} depending on `type`.
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return f"{self.title} ({self.type})"

    def to_api_dict(self):
        data = {
            "id": self.id,
            "title": self.title,
            "shortDescription": self.short_description,
            "type": self.type,
            "approximateDurationMinutes": self.approximate_duration_minutes,
        }
        if self.metadata:
            data["metadata"] = self.metadata
        return data


class LearningPath(models.Model):
    """A saved adaptive learning path (the canvas graph)."""

    STATUS_CHOICES = [
        ("draft", "draft"),
        ("published", "published"),
    ]

    id = models.CharField(
        primary_key=True, max_length=100, default=uuid.uuid4, editable=False
    )
    name = models.CharField(max_length=150)
    description = models.TextField(max_length=1000, blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    version = models.PositiveIntegerField(default=1)
    canvas_zoom = models.FloatField(null=True, blank=True)
    canvas_offset_x = models.FloatField(null=True, blank=True)
    canvas_offset_y = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class Node(models.Model):
    """A node placed on the canvas for a given learning path."""

    TYPE_CHOICES = [
        ("start", "start"),
        ("unit", "unit"),
        ("assessment", "assessment"),
        ("end", "end"),
    ]

    learning_path = models.ForeignKey(
        LearningPath, related_name="nodes", on_delete=models.CASCADE
    )
    # Named external_id (not "id") because Django reserves the "id" field
    # name for the primary key, and this id is only unique *within* a
    # learning path (see unique_together below), not globally.
    external_id = models.CharField(max_length=100)
    component_id = models.CharField(max_length=100)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    label = models.CharField(max_length=150)
    description = models.TextField(max_length=1000, blank=True, default="")
    position_x = models.FloatField()
    position_y = models.FloatField()
    # Holds approximateDurationMinutes and/or assessment {maxScore, passingScore}
    config = models.JSONField(default=dict, blank=True)

    class Meta:
        unique_together = ("learning_path", "external_id")

    def __str__(self):
        return f"{self.label} [{self.type}]"


class Edge(models.Model):
    """A directed connection between two nodes with progression rules."""

    learning_path = models.ForeignKey(
        LearningPath, related_name="edges", on_delete=models.CASCADE
    )
    # See the comment on Node.external_id above — same reasoning applies.
    external_id = models.CharField(max_length=100)
    source_node_id = models.CharField(max_length=100)
    target_node_id = models.CharField(max_length=100)
    label = models.CharField(max_length=150, blank=True, default="")
    priority = models.PositiveIntegerField(null=True, blank=True)
    is_default = models.BooleanField(default=False)
    # {"operator": "AND"|"OR", "rules": [ {...rule...}, ... ]}
    conditions = models.JSONField(default=dict, blank=True)

    class Meta:
        unique_together = ("learning_path", "external_id")

    def __str__(self):
        return f"{self.source_node_id} -> {self.target_node_id}"
