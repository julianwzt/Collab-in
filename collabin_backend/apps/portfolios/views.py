import json
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import CloudStorageService, normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.portfolios.models import Portfolio


def _parse_portfolio_payload(request) -> dict:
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
            raise ApiError(400, "Invalid portfolio data format")
    return data


def _portfolio_to_dict(item: Portfolio, viewer=None, request=None) -> dict:
    tz_name = get_user_timezone(viewer)
    return {
        "portfolioId": item.portfolio_id,
        "idPengguna": item.id_pengguna,
        "title": item.title,
        "description": item.description or "",
        "fileUrl": item.file_url or "",
        "image": normalize_media_url(item.image, request),
        "uploadDate": format_datetime(item.upload_date, tz_name),
    }


@api_view(["GET"])
def get_my_portfolios(request):
    """
    [UC #12 Mengelola Portofolio - Lihat | GET /api/v1/portfolio]
    Mengambil daftar portofolio milik pengguna yang login dengan filter opsional search.
    """
    user = get_authenticated_user(request)
    items = Portfolio.objects.filter(id_pengguna=user.id_pengguna).order_by("-upload_date")
    search_q = (request.query_params.get("search") or "").strip()
    if search_q:
        items = items.filter(title__icontains=search_q)
    return success_response(
        data=[_portfolio_to_dict(p, user, request) for p in items],
        message="Portfolios retrieved successfully",
    )


@api_view(["GET"])
def get_user_portfolios(request, user_id: int):
    """
    [UC #3 & UC #12 Portofolio Pengguna | GET /api/v1/portfolio/<user_id>]
    Mengambil daftar portofolio publik milik pengguna tertentu.
    """
    viewer = get_authenticated_user(request, required=False)
    items = Portfolio.objects.filter(id_pengguna=user_id).order_by("-upload_date")
    return success_response(
        data=[_portfolio_to_dict(p, viewer, request) for p in items],
        message="Portfolios retrieved successfully",
    )


@api_view(["POST"])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def create_portfolio(request):
    """
    [UC #12 Mengelola Portofolio - Tambah | POST /api/v1/create/portfolio]
    Validasi judul wajib, unggah gambar ke CloudStorageService (Cloudinary / lokal)
    jika tersedia, lalu simpan record baru ke tabel portfolio.
    """
    user = get_authenticated_user(request)
    data = _parse_portfolio_payload(request)

    title = (data.get("title") or "").strip()
    if not title:
        raise ApiError(400, "Judul portofolio wajib diisi.")

    image_file = request.FILES.get("image")
    image_url = None
    if image_file is not None:
        image_url = CloudStorageService.upload_file(image_file, folder="portfolios", request=request)
    elif data.get("image"):
        image_url = str(data.get("image")).strip()

    item = Portfolio.objects.create(
        id_pengguna=user.id_pengguna,
        title=title,
        description=(data.get("description") or "").strip() or None,
        file_url=(data.get("fileUrl") or "").strip() or None,
        image=image_url,
    )
    return success_response(
        data=_portfolio_to_dict(item, user, request),
        message="Portfolio created successfully",
    )


@api_view(["PUT", "PATCH"])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def update_portfolio(request, portfolio_id: int):
    """
    [UC #12 Mengelola Portofolio - Edit | PUT/PATCH /api/v1/edit/portfolio/<id>]
    Validasi kepemilikan portofolio, validasi judul jika diubah, unggah gambar baru
    bila ada, lalu perbarui record Portfolio di database.
    """
    user = get_authenticated_user(request)
    item = Portfolio.objects.filter(portfolio_id=portfolio_id).first()
    if not item:
        raise ApiError(404, "Portfolio not found")
    if item.id_pengguna != user.id_pengguna:
        raise ApiError(403, "Access denied")

    data = _parse_portfolio_payload(request)
    if "title" in data:
        title = str(data.get("title") or "").strip()
        if not title:
            raise ApiError(400, "Judul portofolio wajib diisi.")
        item.title = title

    if "description" in data:
        item.description = str(data.get("description") or "").strip() or None
    if "fileUrl" in data:
        item.file_url = str(data.get("fileUrl") or "").strip() or None

    image_file = request.FILES.get("image")
    if image_file is not None:
        item.image = CloudStorageService.upload_file(image_file, folder="portfolios", request=request)
    elif data.get("image"):
        item.image = str(data.get("image")).strip()

    item.save()
    return success_response(
        data=_portfolio_to_dict(item, user, request),
        message="Portfolio updated successfully",
    )


@api_view(["DELETE"])
def delete_portfolio(request, portfolio_id: int | None = None):
    """
    [UC #12 Mengelola Portofolio - Hapus | DELETE /api/v1/delete/portfolio]
    Validasi kepemilikan portofolio lalu hapus permanen record dari database.
    """
    user = get_authenticated_user(request)
    pid = portfolio_id or (request.data or {}).get("portfolioId") or request.query_params.get("portfolioId")
    if not pid:
        raise ApiError(400, "portfolioId is required")

    item = Portfolio.objects.filter(portfolio_id=int(pid)).first()
    if not item:
        raise ApiError(404, "Portfolio not found")
    if item.id_pengguna != user.id_pengguna:
        raise ApiError(403, "Access denied")

    item.delete()
    return success_response(data=None, message="Portfolio deleted successfully")
