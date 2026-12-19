import json
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.activity_logs.services import log_activity
from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import CloudStorageService
from apps.core.timezone_utils import parse_datetime_input
from apps.notifications.services import notify_project_members
from apps.projects.models import Project
from apps.projects.services import project_to_dict, sync_project_categories, sync_project_skills


def _parse_multipart_or_json(request) -> dict:
    data = {}
    if isinstance(request.data, dict):
        data = dict(request.data)

    raw_json = request.data.get("data") if hasattr(request.data, "get") else None
    if isinstance(raw_json, str) and raw_json.strip():
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, dict):
                data.update(parsed)
        except Exception:
            raise ApiError(400, "Invalid project data format")
    return data


def _parse_str_list(raw) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str):
        s = raw.strip()
        if s.startswith("["):
            try:
                parsed = json.loads(s)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            except Exception:
                pass
        return [x.strip() for x in s.split(",") if x.strip()]
    return []


@api_view(["POST"])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def create_project(request):
    """
    [UC #5 Membuat Project | POST /api/v1/create/projects]
    Alur Utama:
    1. Validasi JWT pengguna (get_authenticated_user).
    2. Validasi input wajib (title, description), visibility (PUBLIC/PRIVATE), status, dan deadline.
    3. Upload gambar proyek ke CloudStorageService (Cloudinary / lokal) jika ada file.
    4. Simpan record baru ke tabel project (Project).
    5. Sinkronisasi kategori (ProjectCategory) dan keahlian wajib (ProjectSkill).
    6. Catat riwayat ke tabel activity_log (action='CREATED_PROJECT').
    7. Kembalikan data proyek terbaru (project_to_dict).
    Catatan: Marketplace mengambil proyek secara pull via GET /api/v1/projects.
    """
    user = get_authenticated_user(request)
    data = _parse_multipart_or_json(request)

    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    categories = _parse_str_list(data.get("category"))
    required_skills = _parse_str_list(data.get("requiredSkills") or data.get("skills"))

    if not title or not description:
        raise ApiError(400, "Field wajib diisi")

    visibility = (data.get("visibility") or Project.VISIBILITY_PUBLIC).strip().upper()
    if visibility not in (Project.VISIBILITY_PUBLIC, Project.VISIBILITY_PRIVATE):
        raise ApiError(400, "Visibility must be PUBLIC or PRIVATE")

    status_val = (data.get("status") or "OPEN").strip().upper()
    if status_val == "DELETED":
        raise ApiError(400, "Invalid project status")

    deadline_dt = None
    if data.get("deadline"):
        deadline_dt = parse_datetime_input(data.get("deadline"))
        if deadline_dt is None:
            raise ApiError(400, "Format waktu salah")
        if deadline_dt < timezone.now():
            raise ApiError(400, "Tenggat waktu tidak boleh sebelum waktu saat ini")

    picture_file = request.FILES.get("pictureProject") or request.FILES.get("file")
    if picture_file is not None:
        file_url = CloudStorageService.upload_file(picture_file, folder="projects", request=request)
    else:
        file_url = (data.get("fileUrl") or data.get("projectPicture") or "").strip() or None

    project = Project.objects.create(
        user=user,
        title=title,
        description=description,
        status=status_val,
        visibility=visibility,
        repository_link=(data.get("repositoryLink") or "").strip() or None,
        file_url=file_url,
        deadline=deadline_dt,
    )

    if categories:
        sync_project_categories(project, categories)
    if required_skills:
        sync_project_skills(project, required_skills)
    elif categories:
        sync_project_skills(project, categories)

    log_activity(user, project, f"Created project: {project.title}", action="CREATED_PROJECT")

    return success_response(
        data=project_to_dict(project, user, request),
        message="Project created successfully",
    )


@api_view(["GET"])
def get_marketplace_projects(request):
    """
    [UC #4 Melihat Marketplace | GET /api/v1/projects]
    Alur Utama:
    1. Autentikasi opsional (get_authenticated_user(required=False)).
    2. Ambil proyek aktif (status != DELETED) dengan filter visibility: PUBLIC,
       atau milik user / proyek yang sudah diterima (ACCEPTED) jika user login.
    3. Terapkan filter query parameter opsional: search, category, dan status.
    4. Urutkan hasil sesuai parameter sort (recommended berbasis kecocokan skill,
       oldest, deadline, atau terbaru).
    """
    user = get_authenticated_user(request, required=False)

    qs = Project.objects.select_related("user").prefetch_related("categories", "project_skills__skill").exclude(
        status__iexact="DELETED"
    )

    # DPPL UC #5: hanya project PUBLIC muncul di marketplace, plus project milik/diikuti user jika filter khusus
    if user:
        joined_ids = list(
            Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED").values_list(
                "project_id", flat=True
            )
        )
        qs = qs.filter(Q(visibility__iexact="PUBLIC") | Q(user=user) | Q(project_id__in=joined_ids))
    else:
        qs = qs.filter(visibility__iexact="PUBLIC")

    search_q = (request.query_params.get("search") or "").strip()
    if search_q:
        qs = qs.filter(
            Q(title__icontains=search_q)
            | Q(description__icontains=search_q)
            | Q(categories__category__icontains=search_q)
            | Q(project_skills__skill__skill_name__icontains=search_q)
        ).distinct()

    category_q = (request.query_params.get("category") or "").strip()
    if category_q and category_q.lower() != "semua":
        qs = qs.filter(categories__category__icontains=category_q).distinct()

    status_q = (request.query_params.get("status") or "").strip().upper()
    if status_q and status_q != "ALL":
        qs = qs.filter(status__iexact=status_q)

    projects = list(qs.order_by("-project_id"))

    # Optional skill-based recommendation scoring for DPPL UC #4 "Rekomendasi"
    sort_by = (request.query_params.get("sort") or "").strip().lower()
    if sort_by == "recommended" and user:
        user_skills = {s.lower() for s in user.get_skills_list()}

        def score_project(proj: Project) -> tuple:
            proj_terms = {c.lower() for c in proj.get_categories()} | {s.lower() for s in proj.get_required_skills()}
            matches = sum(1 for us in user_skills if any(us in pt or pt in us for pt in proj_terms))
            return (matches, proj.project_id)

        projects.sort(key=score_project, reverse=True)
    elif sort_by == "oldest":
        projects.sort(key=lambda p: p.project_id)
    elif sort_by == "deadline":
        projects.sort(key=lambda p: (p.deadline is None, p.deadline or timezone.now()))

    return success_response(
        data=[project_to_dict(p, user, request) for p in projects],
        message="All projects retrieved successfully",
    )


@api_view(["GET"])
def get_my_projects(request):
    """
    [UC #6 Melihat Daftar Kolaborasi | GET /api/v1/users/projects]
    Mengambil seluruh proyek yang dibuat (dimiliki) oleh pengguna yang sedang login
    dengan status selain DELETED.
    """
    user = get_authenticated_user(request)
    projects = (
        Project.objects.select_related("user")
        .prefetch_related("categories", "project_skills__skill")
        .filter(user=user)
        .exclude(status__iexact="DELETED")
        .order_by("-project_id")
    )
    return success_response(
        data=[project_to_dict(p, user, request) for p in projects],
        message="Projects retrieved successfully",
    )


@api_view(["GET"])
def view_project(request, project_id: int):
    """
    [UC #4 Melihat Marketplace - Detail Proyek | GET /api/v1/projects/<project_id>/view]
    Mengambil detail satu proyek. Jika visibility=PRIVATE, hanya Project Owner atau
    anggota (Collaboration) yang diizinkan mengakses (else 403 Forbidden).
    """
    user = get_authenticated_user(request, required=False)
    project = (
        Project.objects.select_related("user")
        .prefetch_related("categories", "project_skills__skill")
        .filter(project_id=project_id)
        .exclude(status__iexact="DELETED")
        .first()
    )
    if not project:
        raise ApiError(404, "Project not found")

    if (project.visibility or "").upper() == Project.VISIBILITY_PRIVATE:
        is_owner = user and project.user_id == user.id_pengguna
        is_member = user and Collaboration.objects.filter(
            project_id=project.project_id, id_pengguna=user.id_pengguna
        ).exists()
        if not is_owner and not is_member:
            raise ApiError(403, "Proyek ini bersifat privat")

    return success_response(
        data=project_to_dict(project, user, request),
        message="Project retrieved successfully",
    )


@api_view(["PATCH", "PUT"])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def update_project(request, project_id: int):
    """
    [UC #5 / UC #9 Kelola Proyek | PATCH/PUT /api/v1/projects/<project_id>]
    Hanya Project Owner yang dapat mengubah detail proyek. Mencatat ActivityLog
    ('UPDATED_PROJECT') dan memicu notify_project_members() apabila status berubah
    menjadi COMPLETED/DONE, deadline berubah, atau deskripsi berubah.
    """
    user = get_authenticated_user(request)
    project = Project.objects.filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    if project.user_id != user.id_pengguna:
        raise ApiError(403, "You are not allowed to edit this project")

    data = _parse_multipart_or_json(request)
    old_description = project.description
    old_deadline = project.deadline
    old_status = project.status

    if "title" in data and data["title"] is not None:
        title = str(data["title"]).strip()
        if not title:
            raise ApiError(400, "Field wajib diisi")
        project.title = title

    if "description" in data and data["description"] is not None:
        project.description = str(data["description"]).strip()

    if "visibility" in data and data["visibility"] is not None:
        vis = str(data["visibility"]).strip().upper()
        if vis not in (Project.VISIBILITY_PUBLIC, Project.VISIBILITY_PRIVATE):
            raise ApiError(400, "Visibility must be PUBLIC or PRIVATE")
        project.visibility = vis

    if "status" in data and data["status"] is not None:
        st = str(data["status"]).strip().upper()
        if st == "DELETED":
            raise ApiError(400, "Invalid project status")
        project.status = st

    if "repositoryLink" in data and data["repositoryLink"] is not None:
        project.repository_link = str(data["repositoryLink"]).strip() or None

    if "deadline" in data and data["deadline"]:
        dt = parse_datetime_input(data["deadline"])
        if dt is None:
            raise ApiError(400, "Format waktu salah")
        project.deadline = dt

    picture_file = request.FILES.get("pictureProject") or request.FILES.get("file")
    if picture_file is not None:
        project.file_url = CloudStorageService.upload_file(picture_file, folder="projects", request=request)
    elif "fileUrl" in data and data["fileUrl"] is not None:
        project.file_url = str(data["fileUrl"]).strip() or project.file_url

    project.save()

    if "category" in data and data["category"] is not None:
        sync_project_categories(project, _parse_str_list(data["category"]))
    if "requiredSkills" in data or "skills" in data:
        sync_project_skills(project, _parse_str_list(data.get("requiredSkills") or data.get("skills")))

    log_activity(user, project, f"Updated project: {project.title}", action="UPDATED_PROJECT")

    # Fixed notifications that were previously commented out in Spring Boot
    if (project.status or "").upper() in ("COMPLETED", "DONE") and (old_status or "").upper() not in ("COMPLETED", "DONE"):
        notify_project_members(
            project,
            user.id_pengguna,
            "PROJECT_COMPLETED",
            "Proyek Selesai",
            f"Proyek '{project.title}' telah ditandai selesai oleh Project Owner.",
        )
    if project.deadline != old_deadline and project.deadline is not None:
        notify_project_members(
            project,
            user.id_pengguna,
            "PROJECT_DEADLINE_UPDATED",
            "Perubahan Tenggat Waktu",
            f"Tenggat waktu proyek '{project.title}' diperbarui.",
        )
    if project.description != old_description:
        notify_project_members(
            project,
            user.id_pengguna,
            "PROJECT_DESCRIPTION_UPDATED",
            "Pembaruan Deskripsi Proyek",
            f"Deskripsi proyek '{project.title}' telah diperbarui oleh Project Owner.",
        )

    return success_response(
        data=project_to_dict(project, user, request),
        message="Project updated successfully",
    )


@api_view(["DELETE"])
def delete_project(request, project_id: int | None = None):
    """
    [Soft Delete Proyek | DELETE /api/v1/delete/projects atau /projects/<id>/delete]
    Hanya Project Owner yang dapat menghapus proyek. Mengubah status menjadi 'DELETED'
    dan mencatat ActivityLog ('DELETED_PROJECT').
    """
    user = get_authenticated_user(request)
    pid = project_id or (request.data or {}).get("projectId") or request.query_params.get("projectId")
    if not pid:
        raise ApiError(400, "Project ID is required")

    project = Project.objects.filter(project_id=int(pid)).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    if project.user_id != user.id_pengguna:
        raise ApiError(403, "You are not allowed to delete this project")

    project.status = "DELETED"
    project.save(update_fields=["status"])
    log_activity(user, project, f"Deleted project: {project.title}", action="DELETED_PROJECT")
    return success_response(data=None, message="Project deleted successfully")
