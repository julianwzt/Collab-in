from django.db import models
from django.utils import timezone
from apps.users.models import CollabUser, Skill


class Project(models.Model):
    VISIBILITY_PUBLIC = "PUBLIC"
    VISIBILITY_PRIVATE = "PRIVATE"

    project_id = models.AutoField(primary_key=True)
    user = models.ForeignKey(
        CollabUser,
        on_delete=models.CASCADE,
        related_name="owned_projects",
        db_column="id_pengguna",
        null=True,
    )
    title = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=50, default="OPEN")
    visibility = models.CharField(max_length=20, default=VISIBILITY_PUBLIC)
    repository_link = models.CharField(max_length=500, null=True, blank=True)
    file_url = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    deadline = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "project"
        ordering = ["-project_id"]

    def get_categories(self) -> list[str]:
        return list(self.categories.values_list("category", flat=True))

    def get_required_skills(self) -> list[str]:
        return list(self.project_skills.select_related("skill").values_list("skill__skill_name", flat=True))

    def __str__(self):
        return self.title


class ProjectCategory(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="categories",
        db_column="project_id",
    )
    category = models.CharField(max_length=255)

    class Meta:
        db_table = "project_category"


class ProjectSkill(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="project_skills",
        db_column="project_id",
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.CASCADE,
        related_name="skill_projects",
        db_column="skill_id",
    )

    class Meta:
        db_table = "project_skills"
        unique_together = ("project", "skill")
