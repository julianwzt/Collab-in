from apps.collaborations.models import Collaboration
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.projects.models import Project, ProjectCategory, ProjectSkill
from apps.users.models import Skill


def sync_project_categories(project: Project, categories: list[str]):
    ProjectCategory.objects.filter(project=project).delete()
    seen = set()
    for raw in categories:
        cat = str(raw).strip()
        if not cat or cat.lower() in seen:
            continue
        seen.add(cat.lower())
        ProjectCategory.objects.create(project=project, category=cat)


def sync_project_skills(project: Project, skills: list[str]):
    ProjectSkill.objects.filter(project=project).delete()
    seen = set()
    for raw in skills:
        name = str(raw).strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        skill, _ = Skill.objects.get_or_create(skill_name=name)
        ProjectSkill.objects.get_or_create(project=project, skill=skill)


def project_to_dict(project: Project, viewer=None, request=None) -> dict:
    tz_name = get_user_timezone(viewer)
    owner_data = None
    if project.user:
        owner_data = {
            "id": project.user.id_pengguna,
            "userId": project.user.id_pengguna,
            "fullName": project.user.nama_lengkap,
            "username": project.user.username or "",
            "email": project.user.email or "",
            "posisiSaatIni": project.user.posisi_saat_ini or "",
            "profilePicture": normalize_media_url(project.user.profile_picture, request),
        }

    accepted_count = Collaboration.objects.filter(project_id=project.project_id, status__iexact="ACCEPTED").count()
    pending_count = Collaboration.objects.filter(project_id=project.project_id, status__iexact="PENDING").count()

    return {
        "id": project.project_id,
        "projectId": project.project_id,
        "title": project.title,
        "description": project.description or "",
        "category": project.get_categories(),
        "requiredSkills": project.get_required_skills(),
        "status": project.status or "OPEN",
        "visibility": project.visibility or Project.VISIBILITY_PUBLIC,
        "repositoryLink": project.repository_link or "",
        "projectPicture": normalize_media_url(project.file_url, request),
        "fileUrl": normalize_media_url(project.file_url, request),
        "deadline": format_datetime(project.deadline, tz_name),
        "createdAt": format_datetime(project.created_at, tz_name),
        "memberCount": 1 + accepted_count,
        "pendingCount": pending_count,
        "owner": owner_data,
    }
