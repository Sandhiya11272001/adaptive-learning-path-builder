from django.contrib import admin

from .models import Component, Edge, LearningPath, Node


@admin.register(Component)
class ComponentAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "type", "approximate_duration_minutes")
    list_filter = ("type",)


class NodeInline(admin.TabularInline):
    model = Node
    extra = 0


class EdgeInline(admin.TabularInline):
    model = Edge
    extra = 0


@admin.register(LearningPath)
class LearningPathAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "status", "version", "updated_at")
    inlines = [NodeInline, EdgeInline]
