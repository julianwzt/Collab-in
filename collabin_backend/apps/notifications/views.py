from django.utils import timezone
from rest_framework.decorators import api_view

from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.notifications.models import Notification
from apps.notifications.services import check_project_deadline_reminders, notification_to_dict


@api_view(["GET"])
def get_my_notifications(request):
    """
    [UC #10 Menerima Notifikasi | GET /api/v1/notifications]
    Alur Utama (REST pull/polling, serverless-safe):
    1. Validasi JWT pengguna.
    2. Jalankan check_project_deadline_reminders() untuk user ini (H-30..H-1 & OVERDUE).
    3. Ambil seluruh Notification milik pengguna terurut dari created_at terbaru.
    """
    user = get_authenticated_user(request)
    # Trigger lightweight deadline check for this user on Vercel serverless
    check_project_deadline_reminders(target_user_id=user.id_pengguna)

    items = Notification.objects.filter(recipient_user_id=user.id_pengguna).order_by("-created_at")
    return success_response(
        data=[notification_to_dict(n, user, request) for n in items],
        message="Notifications retrieved successfully",
    )


@api_view(["GET"])
def get_unread_notifications(request):
    """
    [UC #10 Menerima Notifikasi | GET /api/v1/notifications/unread]
    Mengembalikan jumlah notifikasi yang belum dibaca (unreadCount) beserta daftarnya.
    """
    user = get_authenticated_user(request)
    qs = Notification.objects.filter(recipient_user_id=user.id_pengguna, is_read=False).order_by("-created_at")
    return success_response(
        data={
            "unreadCount": qs.count(),
            "notifications": [notification_to_dict(n, user, request) for n in qs],
        },
        message="Unread notifications retrieved successfully",
    )


@api_view(["PATCH"])
def mark_notification_read(request, notification_id: int):
    """
    [UC #10 Menerima Notifikasi | PATCH /api/v1/notifications/<id>/read]
    Validasi kepemilikan notifikasi, lalu ubah is_read=True dan isi timestamp read_at.
    """
    user = get_authenticated_user(request)
    notif = Notification.objects.filter(notification_id=notification_id).first()
    if not notif:
        raise ApiError(404, "Notification not found")
    if notif.recipient_user_id != user.id_pengguna:
        raise ApiError(403, "You are not allowed to access this notification")

    if not notif.is_read:
        notif.is_read = True
        notif.read_at = timezone.now()
        notif.save(update_fields=["is_read", "read_at"])

    return success_response(
        data=notification_to_dict(notif, user, request),
        message="Notification marked as read successfully",
    )


@api_view(["PATCH"])
def mark_all_notifications_read(request):
    """
    [UC #10 Menerima Notifikasi | PATCH /api/v1/notifications/read-all]
    Menandai seluruh notifikasi belum dibaca milik pengguna menjadi dibaca (bulk_update).
    """
    user = get_authenticated_user(request)
    now = timezone.now()
    unread = list(Notification.objects.filter(recipient_user_id=user.id_pengguna, is_read=False))
    for n in unread:
        n.is_read = True
        n.read_at = now
    if unread:
        Notification.objects.bulk_update(unread, ["is_read", "read_at"])

    all_items = Notification.objects.filter(recipient_user_id=user.id_pengguna).order_by("-created_at")
    return success_response(
        data=[notification_to_dict(n, user, request) for n in all_items],
        message="All notifications marked as read successfully",
    )
