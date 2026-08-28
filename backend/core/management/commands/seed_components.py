from django.core.management.base import BaseCommand

from core.models import Component

COMPONENTS = [
    {
        "id": "cmp-assess-math-1",
        "title": "Math Module 1",
        "short_description": "Baseline math diagnostic used to route learners.",
        "type": "assessment",
        "approximate_duration_minutes": 35,
        "metadata": {"assessment": {"maxScore": 100, "passingScore": 50}},
    },
    {
        "id": "cmp-unit-math-2-easy",
        "title": "Math Module 2 - Easy",
        "short_description": "Foundational math remediation unit for learners who scored below passing.",
        "type": "unit",
        "approximate_duration_minutes": 35,
        "metadata": {"unit": {"recommendedMinutes": 30}},
    },
    {
        "id": "cmp-unit-math-2-advanced",
        "title": "Math Module 2 - Advanced",
        "short_description": "Stretch math unit for learners who passed Module 1.",
        "type": "unit",
        "approximate_duration_minutes": 35,
        "metadata": {"unit": {"recommendedMinutes": 35}},
    },
    {
        "id": "cmp-assess-reading-1",
        "title": "Reading & Comp Module 1",
        "short_description": "Baseline reading and comprehension diagnostic.",
        "type": "assessment",
        "approximate_duration_minutes": 32,
        "metadata": {"assessment": {"maxScore": 100, "passingScore": 55}},
    },
    {
        "id": "cmp-unit-reading-2-easy",
        "title": "R&C Module 2 - Easy",
        "short_description": "Foundational reading remediation unit.",
        "type": "unit",
        "approximate_duration_minutes": 32,
        "metadata": {"unit": {"recommendedMinutes": 30}},
    },
    {
        "id": "cmp-unit-reading-2-advanced",
        "title": "R&C Module 2 - Advanced",
        "short_description": "Stretch reading unit for strong performers.",
        "type": "unit",
        "approximate_duration_minutes": 32,
        "metadata": {"unit": {"recommendedMinutes": 32}},
    },
]


class Command(BaseCommand):
    help = "Seeds example content components used to populate the left-side panel."

    def handle(self, *args, **options):
        created, updated = 0, 0
        for item in COMPONENTS:
            _obj, was_created = Component.objects.update_or_create(
                id=item["id"],
                defaults={
                    "title": item["title"],
                    "short_description": item["short_description"],
                    "type": item["type"],
                    "approximate_duration_minutes": item["approximate_duration_minutes"],
                    "metadata": item["metadata"],
                },
            )
            created += int(was_created)
            updated += int(not was_created)

        self.stdout.write(
            self.style.SUCCESS(f"Seeded components: {created} created, {updated} updated.")
        )
