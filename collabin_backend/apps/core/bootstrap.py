import os
import threading
from django.conf import settings
from django.core.management import call_command
from django.db import connection
from django.db.migrations.recorder import MigrationRecorder

_LOCK = threading.Lock()
_BOOTSTRAPPED = False


def ensure_database_ready() -> None:
    global _BOOTSTRAPPED
    if _BOOTSTRAPPED:
        return

    with _LOCK:
        if _BOOTSTRAPPED:
            return

        db_engine = settings.DATABASES.get("default", {}).get("ENGINE", "")
        if not os.environ.get("VERCEL") and "sqlite3" in db_engine:
            _BOOTSTRAPPED = True
            return

        tables = set(connection.introspection.table_names())
        needs_migrate = (
            "users" not in tables
            or "project" not in tables
            or "django_migrations" not in tables
        )

        if not needs_migrate:
            has_latest_user_mig = MigrationRecorder.Migration.objects.filter(
                app="users",
                name="0002_collabuser_otp_channel_collabuser_otp_code_and_more",
            ).exists()
            if not has_latest_user_mig:
                needs_migrate = True

        if needs_migrate:
            call_command("migrate", interactive=False, verbosity=0)

        from apps.users.models import CollabUser

        if CollabUser.objects.count() == 0:
            call_command("seed_collabin")

        _BOOTSTRAPPED = True
