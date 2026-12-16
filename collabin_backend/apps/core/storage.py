import os
import re
import time
from pathlib import Path
import requests
from django.conf import settings

from apps.core.exceptions import ApiError

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".pdf"}


class CloudStorageService:
    """
    Cloud storage adapter for serverless Vercel deployment.
    Priority:
      1. Cloudinary (CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME + API_KEY + API_SECRET)
      2. Vercel Blob (BLOB_READ_WRITE_TOKEN)
      3. S3 / Cloudflare R2 / Supabase Storage S3 (S3_BUCKET_NAME + AWS creds)
      4. Local media storage fallback (dev only)
    """

    @staticmethod
    def _validate_and_sanitize(uploaded_file) -> tuple[str, bytes, str]:
        if uploaded_file is None:
            raise ApiError(400, "File is required")

        original_name = getattr(uploaded_file, "name", None) or "upload.png"
        ext = Path(original_name).suffix.lower()
        if ext and ext not in ALLOWED_EXTENSIONS:
            raise ApiError(400, f"File extension '{ext}' is not supported")

        if uploaded_file.size and uploaded_file.size > MAX_UPLOAD_BYTES:
            raise ApiError(400, "File size must be at most 10MB")

        safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(original_name).name)
        filename = f"{int(time.time() * 1000)}_{safe_name}"
        content = uploaded_file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise ApiError(400, "File size must be at most 10MB")
        content_type = getattr(uploaded_file, "content_type", "application/octet-stream") or "application/octet-stream"
        return filename, content, content_type

    @classmethod
    def upload_file(cls, uploaded_file, folder: str = "uploads", request=None) -> str:
        filename, content, content_type = cls._validate_and_sanitize(uploaded_file)

        # 1. Cloudinary
        cloudinary_url = os.environ.get("CLOUDINARY_URL", "").strip()
        cloud_name = os.environ.get("CLOUDINARY_CLOUD_NAME", "").strip()
        api_key = os.environ.get("CLOUDINARY_API_KEY", "").strip()
        api_secret = os.environ.get("CLOUDINARY_API_SECRET", "").strip()
        if cloudinary_url or (cloud_name and api_key and api_secret):
            return cls._upload_cloudinary(content, filename, folder, cloud_name, api_key, api_secret)

        # 2. Vercel Blob
        blob_token = os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip()
        if blob_token:
            return cls._upload_vercel_blob(content, f"collabin/{folder}/{filename}", content_type, blob_token)

        # 3. S3 / R2 / Supabase Storage
        s3_bucket = os.environ.get("S3_BUCKET_NAME", "").strip()
        if s3_bucket:
            return cls._upload_s3(content, f"collabin/{folder}/{filename}", content_type, s3_bucket)

        # 4. Local fallback (dev)
        if os.environ.get("VERCEL"):
            raise ApiError(
                500,
                "Cloud storage belum dikonfigurasi. Atur CLOUDINARY_URL, BLOB_READ_WRITE_TOKEN, atau S3_BUCKET_NAME di environment variables Vercel.",
            )

        target_dir = Path(settings.MEDIA_ROOT) / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        target_path = target_dir / filename
        with open(target_path, "wb") as f:
            f.write(content)

        rel_url = f"{settings.MEDIA_URL.rstrip('/')}/{folder}/{filename}"
        if request is not None:
            return request.build_absolute_uri(rel_url)
        return rel_url

    @staticmethod
    def _upload_cloudinary(content: bytes, filename: str, folder: str, cloud_name: str, api_key: str, api_secret: str) -> str:
        import cloudinary
        import cloudinary.uploader

        if cloud_name and api_key and api_secret:
            cloudinary.config(cloud_name=cloud_name, api_key=api_key, api_secret=api_secret, secure=True)
        else:
            cloudinary.config(secure=True)

        public_id = Path(filename).stem
        result = cloudinary.uploader.upload(
            content,
            folder=f"collabin/{folder}",
            public_id=public_id,
            resource_type="auto",
            overwrite=True,
        )
        url = result.get("secure_url") or result.get("url")
        if not url:
            raise ApiError(500, "Cloudinary upload did not return a URL")
        return url

    @staticmethod
    def _upload_vercel_blob(content: bytes, pathname: str, content_type: str, token: str) -> str:
        resp = requests.put(
            f"https://blob.vercel-storage.com/{pathname}",
            headers={
                "authorization": f"Bearer {token}",
                "x-api-version": "7",
                "x-content-type": content_type,
                "x-add-random-suffix": "1",
            },
            data=content,
            timeout=30,
        )
        if resp.status_code not in (200, 201):
            raise ApiError(500, f"Vercel Blob upload failed: {resp.text}")
        data = resp.json()
        url = data.get("url")
        if not url:
            raise ApiError(500, "Vercel Blob upload did not return a URL")
        return url

    @staticmethod
    def _upload_s3(content: bytes, key: str, content_type: str, bucket: str) -> str:
        import boto3

        endpoint_url = os.environ.get("S3_ENDPOINT_URL") or None
        region = os.environ.get("AWS_REGION", "auto")
        client = boto3.client(
            "s3",
            endpoint_url=endpoint_url,
            region_name=region,
            aws_access_key_id=os.environ.get("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.environ.get("AWS_SECRET_ACCESS_KEY"),
        )
        client.put_object(
            Bucket=bucket,
            Key=key,
            Body=content,
            ContentType=content_type,
        )
        public_base = os.environ.get("S3_PUBLIC_URL", "").rstrip("/")
        if public_base:
            return f"{public_base}/{key}"
        if endpoint_url:
            return f"{endpoint_url.rstrip('/')}/{bucket}/{key}"
        return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"


def normalize_media_url(url: str | None, request=None) -> str | None:
    if not url:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if cleaned.startswith(("http://", "https://", "data:")):
        return cleaned
    if request is not None:
        return request.build_absolute_uri(cleaned if cleaned.startswith("/") else f"/{cleaned}")
    return cleaned
