from rest_framework.decorators import api_view

from apps.chat.models import ProjectMessage, ProjectMessageRead
from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.notifications.services import notify_project_members
from apps.projects.models import Project
from apps.users.models import CollabUser


MAX_MESSAGE_LENGTH = 2000


def _require_project_member(user, project_id: int) -> Project:
    project = Project.objects.select_related("user").filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project tidak ditemukan")

    is_owner = project.user_id == user.id_pengguna
    is_accepted = Collaboration.objects.filter(
        project_id=project_id,
        id_pengguna=user.id_pengguna,
        status__iexact="ACCEPTED",
    ).exists()
    if not is_owner and not is_accepted:
        raise ApiError(403, "Kamu belum menjadi anggota project ini")
    return project


def _message_to_dict(msg: ProjectMessage, users_map: dict[int, CollabUser], tz_name: str, request=None) -> dict:
    sender = users_map.get(msg.sender_id)
    return {
        "id": msg.message_id,
        "projectId": msg.project_id,
        "senderId": msg.sender_id,
        "senderName": sender.nama_lengkap if sender else "Pengguna",
        "senderPicture": normalize_media_url(sender.profile_picture, request) if sender else None,
        "text": msg.text,
        "createdAt": format_datetime(msg.created_at, tz_name),
    }


def _mark_read(user_id: int, project_id: int, last_message_id: int):
    state, _ = ProjectMessageRead.objects.get_or_create(
        project_id=project_id,
        user_id=user_id,
        defaults={"last_read_message_id": 0},
    )
    if last_message_id > state.last_read_message_id:
        state.last_read_message_id = last_message_id
        state.save(update_fields=["last_read_message_id"])


@api_view(["GET"])
def get_conversations(request):
    """
    [UC #14 Chat Tim Proyek | GET /api/v1/messages/conversations]
    Mengambil daftar ruang diskusi proyek (proyek dimiliki & diikuti/ACCEPTED)
    lengkap dengan pesan terakhir dan jumlah pesan belum dibaca (unreadCount).
    """
    user = get_authenticated_user(request)
    tz_name = get_user_timezone(user)

    owned = list(Project.objects.select_related("user").filter(user=user).exclude(status__iexact="DELETED"))
    joined_ids = list(
        Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED").values_list(
            "project_id", flat=True
        )
    )
    joined = list(
        Project.objects.select_related("user")
        .filter(project_id__in=joined_ids)
        .exclude(status__iexact="DELETED")
    )

    projects_map = {}
    for p in owned + joined:
        projects_map[p.project_id] = p

    conversations = []
    for pid, proj in projects_map.items():
        read_state = ProjectMessageRead.objects.filter(project_id=pid, user_id=user.id_pengguna).first()
        last_read_id = read_state.last_read_message_id if read_state else 0
        last_msg = ProjectMessage.objects.filter(project_id=pid).order_by("-message_id").first()
        users_map = {}
        if last_msg:
            sender = CollabUser.objects.filter(id_pengguna=last_msg.sender_id).first()
            if sender:
                users_map[sender.id_pengguna] = sender

        member_count = 1 + Collaboration.objects.filter(project_id=pid, status__iexact="ACCEPTED").count()
        unread_count = (
            ProjectMessage.objects.filter(project_id=pid, message_id__gt=last_read_id)
            .exclude(sender_id=user.id_pengguna)
            .count()
        )
        conversations.append(
            {
                "projectId": pid,
                "title": proj.title,
                "projectPicture": normalize_media_url(proj.file_url, request),
                "isOwner": proj.user_id == user.id_pengguna,
                "memberCount": member_count,
                "lastMessage": _message_to_dict(last_msg, users_map, tz_name, request) if last_msg else None,
                "unreadCount": unread_count,
            }
        )

    conversations.sort(
        key=lambda c: (c["lastMessage"] is not None, c["lastMessage"]["createdAt"] if c["lastMessage"] else ""),
        reverse=True,
    )
    return success_response(data=conversations, message="Conversations found")


@api_view(["GET", "POST"])
def project_messages(request, project_id: int):
    """
    [UC #14 Chat Tim Proyek | GET/POST /api/v1/messages/project/<project_id>]
    Hanya dapat diakses oleh Project Owner atau kolaborator ACCEPTED (_require_project_member).
    GET: Ambil seluruh riwayat pesan dan perbarui penanda ProjectMessageRead.
    POST: Validasi isi pesan (<= 2000 karakter), simpan ProjectMessage, perbarui
    status baca pengirim, dan kirim notifikasi NEW_MESSAGE ke anggota lain.
    """
    user = get_authenticated_user(request)
    project = _require_project_member(user, project_id)
    tz_name = get_user_timezone(user)

    if request.method == "GET":
        messages = list(ProjectMessage.objects.filter(project_id=project_id).order_by("message_id"))
        if messages:
            _mark_read(user.id_pengguna, project_id, messages[-1].message_id)
        sender_ids = {m.sender_id for m in messages}
        users_map = {u.id_pengguna: u for u in CollabUser.objects.filter(id_pengguna__in=sender_ids)}
        return success_response(
            data=[_message_to_dict(m, users_map, tz_name, request) for m in messages],
            message="Messages found",
        )

    text = ((request.data or {}).get("text") or "").strip()
    if not text:
        raise ApiError(400, "Pesan tidak boleh kosong")
    if len(text) > MAX_MESSAGE_LENGTH:
        raise ApiError(400, f"Pesan maksimal {MAX_MESSAGE_LENGTH} karakter")

    msg = ProjectMessage.objects.create(project_id=project_id, sender_id=user.id_pengguna, text=text)
    _mark_read(user.id_pengguna, project_id, msg.message_id)

    notify_project_members(
        project,
        user.id_pengguna,
        "NEW_MESSAGE",
        f"Pesan Baru di {project.title}",
        f"{user.nama_lengkap}: {text[:80]}",
    )

    return success_response(
        data=_message_to_dict(msg, {user.id_pengguna: user}, tz_name, request),
        message="Pesan terkirim",
    )
