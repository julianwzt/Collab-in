from django.db.models import Avg
from rest_framework.decorators import api_view

from apps.activity_logs.services import log_activity
from apps.calendars.models import CalendarEvent
from apps.collaborations.models import Collaboration, Recommendation
from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.notifications.services import create_notification, notify_project_members
from apps.projects.models import Project
from apps.projects.services import project_to_dict
from apps.ratings.models import ProjectRating
from apps.users.models import CollabUser


def _build_collaborator_user_payload(collab: Collaboration, member: CollabUser, tz_name: str, request=None) -> dict:
    avg = ProjectRating.objects.filter(rated_user_id=member.id_pengguna).aggregate(avg=Avg("rating_value"))["avg"]
    return {
        "collaborationId": collab.collaboration_id,
        "idPengguna": member.id_pengguna,
        "namaLengkap": member.nama_lengkap,
        "username": member.username or "",
        "email": member.email or "",
        "profilePicture": normalize_media_url(member.profile_picture, request),
        "institusi": member.institusi or "",
        "posisiSaatIni": member.posisi_saat_ini or "",
        "bio": member.bio or "",
        "keahlian": member.keahlian or "",
        "lokasi": member.lokasi or "",
        "whatsapp": member.whatsapp or "",
        "instagram": member.instagram or "",
        "facebook": member.facebook or "",
        "linkedin": member.linkedin or "",
        "github": member.github or "",
        "website": member.website or "",
        "role": collab.role,
        "status": collab.status,
        "requestStatus": collab.status,
        "averageRating": round(float(avg), 2) if avg is not None else 0.0,
        "requestedAt": format_datetime(collab.join_date, tz_name),
    }


def _collaboration_to_dict(collab: Collaboration, project: Project, viewer, request=None) -> dict:
    tz_name = get_user_timezone(viewer)
    proj_dict = project_to_dict(project, viewer, request)
    return {
        "collaborationId": collab.collaboration_id,
        "projectId": collab.project_id,
        "idPengguna": collab.id_pengguna,
        "role": collab.role,
        "status": collab.status,
        "joinDate": format_datetime(collab.join_date, tz_name),
        "project": proj_dict,
        "owner": proj_dict.get("owner"),
    }


@api_view(["POST"])
def request_collaboration(request, project_id: int):
    """
    [UC #9 Mengelola Kolaborasi - Ajukan Join | POST /api/v1/collaboration/request/<project_id>]
    Alur Utama:
    1. Validasi JWT, keberadaan proyek, bukan pemilik proyek, dan proyek belum selesai.
    2. Cek duplikasi pengajuan berstatus PENDING/ACCEPTED (409 Conflict).
    3. Buat record Collaboration dengan status='PENDING'.
    4. Catat ActivityLog ('COLLAB_REQUEST') dan kirim notifikasi ke Project Owner.
    """
    user = get_authenticated_user(request)
    project = Project.objects.select_related("user").filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")

    if project.user_id == user.id_pengguna:
        raise ApiError(400, "Anda tidak dapat mengajukan kolaborasi pada proyek sendiri")

    if (project.status or "").upper() in ("COMPLETED", "DONE", "CLOSED"):
        raise ApiError(400, "Proyek sudah selesai dan tidak menerima anggota baru")

    existing = Collaboration.objects.filter(
        project_id=project.project_id,
        id_pengguna=user.id_pengguna,
        status__in=["PENDING", "ACCEPTED"],
    ).exists()
    if existing:
        raise ApiError(409, "Anda sudah mengajukan kolaborasi pada proyek ini")

    req_role = ((request.data or {}).get("role") or "").strip() if isinstance(request.data, dict) else ""
    if not req_role:
        req_role = user.keahlian or user.posisi_saat_ini or "Collaborator"

    collab = Collaboration.objects.create(
        project_id=project.project_id,
        id_pengguna=user.id_pengguna,
        role=req_role[:255],
        status="PENDING",
    )

    log_activity(user, project, f"Requested collaboration: {collab.role}", action="COLLAB_REQUEST")
    if project.user_id:
        create_notification(
            recipient_user_id=project.user_id,
            actor_user_id=user.id_pengguna,
            project_id=project.project_id,
            collaboration_id=collab.collaboration_id,
            type_name="COLLABORATION_REQUEST",
            title="Permintaan Kolaborasi Baru",
            message=f"{user.nama_lengkap} ingin bergabung ke proyek '{project.title}' sebagai {collab.role}.",
        )

    return success_response(
        data=_collaboration_to_dict(collab, project, user, request),
        message="Collaboration request created successfully",
    )


@api_view(["GET"])
def get_collaboration_by_id(request, collaboration_id: int):
    user = get_authenticated_user(request)
    collab = Collaboration.objects.filter(collaboration_id=collaboration_id).first()
    if not collab:
        raise ApiError(404, "Collaboration not found")
    project = Project.objects.select_related("user").filter(project_id=collab.project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    return success_response(
        data=_collaboration_to_dict(collab, project, user, request),
        message="Collaboration found successfully",
    )


@api_view(["GET"])
def get_my_project_collaboration_status(request, project_id: int):
    user = get_authenticated_user(request)
    project = Project.objects.select_related("user").filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    collab = Collaboration.objects.filter(project_id=project_id, id_pengguna=user.id_pengguna).order_by("-collaboration_id").first()
    if not collab:
        return success_response(data=None, message="Not requested yet")
    return success_response(
        data=_collaboration_to_dict(collab, project, user, request),
        message="Collaboration status retrieved",
    )


@api_view(["POST"])
def accept_or_decline_collaboration(request):
    """
    [UC #9 Mengelola Kolaborasi - Accept/Decline | POST /api/v1/collaboration/action]
    Alur Utama:
    1. Validasi JWT dan kepemilikan proyek (hanya Project Owner -> 403 jika bukan).
    2. Cari permintaan Collaboration berstatus PENDING untuk projectId & userId.
    3. Ubah status menjadi ACCEPTED atau DECLINED.
    4. Catat ActivityLog ('COLLAB_ACCEPTED' / 'COLLAB_DECLINED').
    5. Kirim notifikasi hasil keputusan ke pengguna pelamar.
    """
    owner = get_authenticated_user(request)
    body = request.data or {}
    project_id = body.get("projectId")
    target_user_id = body.get("userId")
    action = (body.get("action") or "").strip().upper()

    if not project_id or not target_user_id or action not in ("ACCEPT", "DECLINE"):
        raise ApiError(400, "projectId, userId, dan action (ACCEPT/DECLINE) wajib diisi")

    project = Project.objects.select_related("user").filter(project_id=int(project_id)).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    if project.user_id != owner.id_pengguna:
        raise ApiError(403, "Hanya Project Owner yang dapat menerima atau menolak permintaan")

    collab = Collaboration.objects.filter(
        project_id=project.project_id,
        id_pengguna=int(target_user_id),
        status__iexact="PENDING",
    ).first()
    if not collab:
        raise ApiError(404, "Permintaan kolaborasi pending tidak ditemukan")

    collab.status = "ACCEPTED" if action == "ACCEPT" else "DECLINED"
    collab.save(update_fields=["status"])

    log_activity(owner, project, f"{action} collaboration on project: {project.title}", action=f"COLLAB_{collab.status}")

    if collab.status == "ACCEPTED":
        create_notification(
            recipient_user_id=collab.id_pengguna,
            actor_user_id=owner.id_pengguna,
            project_id=project.project_id,
            collaboration_id=collab.collaboration_id,
            type_name="COLLABORATION_ACCEPTED",
            title="Permintaan Kolaborasi Diterima",
            message=f"Permintaan Anda untuk bergabung ke proyek '{project.title}' telah diterima.",
        )
    else:
        create_notification(
            recipient_user_id=collab.id_pengguna,
            actor_user_id=owner.id_pengguna,
            project_id=project.project_id,
            collaboration_id=collab.collaboration_id,
            type_name="COLLABORATION_DECLINED",
            title="Permintaan Kolaborasi Ditolak",
            message=f"Permintaan Anda untuk bergabung ke proyek '{project.title}' ditolak.",
        )

    member = CollabUser.objects.filter(id_pengguna=collab.id_pengguna).first()
    tz_name = get_user_timezone(owner)
    collaborator_payload = _build_collaborator_user_payload(collab, member, tz_name, request) if member else None

    return success_response(
        data={
            "status": collab.status.lower(),
            "project": project_to_dict(project, owner, request),
            "collaborators": [collaborator_payload] if collaborator_payload else [],
        },
        message=f"Collaboration {collab.status.lower()} successfully",
    )


@api_view(["GET"])
def get_collaboration_dashboard(request):
    """
    [UC #6 Melihat Daftar Kolaborasi | GET /api/v1/collaboration/dashboard]
    Mengembalikan dua daftar sekaligus untuk pengguna login:
    - requestCollab: daftar pengajuan/keikutsertaan kolaborasi beserta status & peran.
    - ownedProjects: daftar proyek aktif yang dimiliki pengguna.
    """
    user = get_authenticated_user(request)

    collabs = Collaboration.objects.filter(id_pengguna=user.id_pengguna).order_by("-collaboration_id")
    project_ids = [c.project_id for c in collabs]
    projects_map = {
        p.project_id: p
        for p in Project.objects.select_related("user")
        .prefetch_related("categories", "project_skills__skill")
        .filter(project_id__in=project_ids)
        .exclude(status__iexact="DELETED")
    }

    request_collab_list = []
    for c in collabs:
        proj = projects_map.get(c.project_id)
        if proj:
            request_collab_list.append(_collaboration_to_dict(c, proj, user, request))

    owned_projects = [
        project_to_dict(p, user, request)
        for p in Project.objects.select_related("user")
        .prefetch_related("categories", "project_skills__skill")
        .filter(user=user)
        .exclude(status__iexact="DELETED")
        .order_by("-project_id")
    ]

    return success_response(
        data={
            "requestCollab": request_collab_list,
            "ownedProjects": owned_projects,
        },
        message="Collaboration dashboard retrieved successfully",
    )


@api_view(["GET"])
def get_pending_collaborations(request, project_id: int):
    """
    [UC #9 Mengelola Kolaborasi | GET /api/v1/collaboration/project/<project_id>/pending]
    Khusus Project Owner: mengambil daftar pelamar berstatus PENDING beserta rata-rata ratingnya.
    """
    owner = get_authenticated_user(request)
    tz_name = get_user_timezone(owner)
    project = Project.objects.select_related("user").filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    if project.user_id != owner.id_pengguna:
        raise ApiError(403, "Only project owner can view pending collaboration requests")

    pending = Collaboration.objects.filter(project_id=project_id, status__iexact="PENDING")
    users_map = {u.id_pengguna: u for u in CollabUser.objects.filter(id_pengguna__in=[c.id_pengguna for c in pending])}
    collaborators = [
        _build_collaborator_user_payload(c, users_map[c.id_pengguna], tz_name, request)
        for c in pending
        if c.id_pengguna in users_map
    ]

    return success_response(
        data={
            "status": "pending",
            "project": project_to_dict(project, owner, request),
            "collaborators": collaborators,
        },
        message="Pending collaboration requests found successfully",
    )


@api_view(["GET"])
def get_project_collaborators(request, project_id: int):
    """
    [UC #6 Detail Kolaborasi | GET /api/v1/collaboration/detail/project/<project_id>]
    Mengambil detail proyek beserta daftar kolaborator yang sudah ACCEPTED dan averageRating.
    """
    viewer = get_authenticated_user(request, required=False)
    tz_name = get_user_timezone(viewer)
    project = Project.objects.select_related("user").prefetch_related("categories", "project_skills__skill").filter(
        project_id=project_id
    ).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")

    accepted = Collaboration.objects.filter(project_id=project_id, status__iexact="ACCEPTED")
    users_map = {u.id_pengguna: u for u in CollabUser.objects.filter(id_pengguna__in=[c.id_pengguna for c in accepted])}
    collaborators = [
        _build_collaborator_user_payload(c, users_map[c.id_pengguna], tz_name, request)
        for c in accepted
        if c.id_pengguna in users_map
    ]

    return success_response(
        data={
            "status": "accepted",
            "project": project_to_dict(project, viewer, request),
            "collaborators": collaborators,
        },
        message="Project collaborators found successfully",
    )


@api_view(["POST"])
def complete_project(request, project_id: int):
    """
    [UC #9 Mengelola Kolaborasi - Selesaikan Proyek | POST /api/v1/collaboration/project/<id>/complete]
    Hanya Project Owner: ubah Project.status='COMPLETED', tandai seluruh CalendarEvent
    proyek selesai (is_done=True, progress=100), catat ActivityLog, dan kirim notifikasi
    ke seluruh anggota agar dapat melanjutkan ke tahap Rating & Review (UC #11).
    """
    owner = get_authenticated_user(request)
    project = Project.objects.select_related("user").filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")
    if project.user_id != owner.id_pengguna:
        raise ApiError(403, "Hanya Project Owner yang dapat menyelesaikan proyek")

    project.status = "COMPLETED"
    project.save(update_fields=["status"])

    # Sync calendar items for this project as done
    CalendarEvent.objects.filter(project_id=project.project_id).update(is_done=True, progress=100)

    log_activity(owner, project, f"Completed project: {project.title}", action="PROJECT_COMPLETED")
    notify_project_members(
        project,
        owner.id_pengguna,
        "PROJECT_COMPLETED",
        "Proyek Selesai",
        f"Proyek '{project.title}' telah diselesaikan! Terima kasih atas kolaborasinya.",
    )

    return success_response(
        data=project_to_dict(project, owner, request),
        message="Proyek berhasil diselesaikan.",
    )


@api_view(["GET", "POST"])
def recommendations_view(request):
    """
    [Fitur Rekomendasi Talenta | GET/POST /api/v1/recommendations]
    GET: mengambil rekomendasi yang dikirim maupun diterima oleh pengguna.
    POST: mengirim rekomendasi pengguna lain untuk suatu proyek, mencatat ActivityLog,
    dan mengirim Notification tipe 'RECOMMENDATION'.
    """
    user = get_authenticated_user(request)
    tz_name = get_user_timezone(user)

    if request.method == "GET":
        recs = Recommendation.objects.filter(to_user=user.id_pengguna) | Recommendation.objects.filter(rec_user=user.id_pengguna)
        recs = recs.order_by("-timestamp")
        user_ids = {r.rec_user for r in recs} | {r.to_user for r in recs}
        proj_ids = {r.project_id for r in recs}
        users_map = {u.id_pengguna: u for u in CollabUser.objects.filter(id_pengguna__in=user_ids)}
        projs_map = {p.project_id: p for p in Project.objects.filter(project_id__in=proj_ids)}

        items = []
        for r in recs:
            sender = users_map.get(r.rec_user)
            receiver = users_map.get(r.to_user)
            proj = projs_map.get(r.project_id)
            items.append(
                {
                    "recommendationId": r.recommendation_id,
                    "recUser": r.rec_user,
                    "recUserName": sender.nama_lengkap if sender else "",
                    "recUserPicture": normalize_media_url(sender.profile_picture, request) if sender else None,
                    "toUser": r.to_user,
                    "toUserName": receiver.nama_lengkap if receiver else "",
                    "toUserPicture": normalize_media_url(receiver.profile_picture, request) if receiver else None,
                    "projectId": r.project_id,
                    "projectTitle": proj.title if proj else "",
                    "message": r.message,
                    "status": r.status,
                    "timestamp": format_datetime(r.timestamp, tz_name),
                }
            )
        return success_response(data=items, message="Recommendations retrieved successfully")

    body = request.data or {}
    to_user_id = body.get("toUserId") or body.get("toUser")
    project_id = body.get("projectId")
    message = (body.get("message") or "").strip()

    if not to_user_id or not project_id:
        raise ApiError(400, "toUserId dan projectId wajib diisi")

    if int(to_user_id) == user.id_pengguna:
        raise ApiError(400, "Tidak dapat merekomendasikan diri sendiri")

    target_user = CollabUser.objects.filter(id_pengguna=int(to_user_id)).first()
    project = Project.objects.filter(project_id=int(project_id)).exclude(status__iexact="DELETED").first()
    if not target_user or not project:
        raise ApiError(404, "Pengguna atau proyek tidak ditemukan")

    rec = Recommendation.objects.create(
        rec_user=user.id_pengguna,
        to_user=target_user.id_pengguna,
        project_id=project.project_id,
        message=message or f"{user.nama_lengkap} merekomendasikan Anda untuk bergabung di proyek '{project.title}'.",
        status="PENDING",
    )

    log_activity(user, project, f"Recommended {target_user.nama_lengkap} for {project.title}", action="RECOMMENDATION_SENT")
    create_notification(
        recipient_user_id=target_user.id_pengguna,
        actor_user_id=user.id_pengguna,
        project_id=project.project_id,
        type_name="RECOMMENDATION",
        title="Rekomendasi Proyek Baru",
        message=rec.message,
    )

    return success_response(
        data={
            "recommendationId": rec.recommendation_id,
            "projectId": rec.project_id,
            "toUser": rec.to_user,
            "status": rec.status,
            "message": rec.message,
        },
        message="Rekomendasi berhasil dikirim",
    )


@api_view(["PATCH"])
def respond_recommendation(request, rec_id: int):
    """
    [Fitur Rekomendasi Talenta | PATCH /api/v1/recommendations/<rec_id>/respond]
    Penerima rekomendasi menanggapi dengan action ACCEPT atau REJECT.
    """
    user = get_authenticated_user(request)
    rec = Recommendation.objects.filter(recommendation_id=rec_id).first()
    if not rec:
        raise ApiError(404, "Recommendation not found")
    if rec.to_user != user.id_pengguna:
        raise ApiError(403, "Anda tidak memiliki akses untuk menanggapi rekomendasi ini")

    action = ((request.data or {}).get("action") or "").strip().upper()
    if action not in ("ACCEPT", "REJECT"):
        raise ApiError(400, "Action harus ACCEPT atau REJECT")

    rec.status = "ACCEPTED" if action == "ACCEPT" else "REJECTED"
    rec.save(update_fields=["status"])

    return success_response(
        data={"recommendationId": rec.recommendation_id, "status": rec.status},
        message=f"Rekomendasi berhasil di-{rec.status.lower()}",
    )
