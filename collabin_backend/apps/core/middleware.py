from apps.core.bootstrap import ensure_database_ready


class AutoMigrateMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path not in ("/", "/api/v1/health"):
            ensure_database_ready()
        return self.get_response(request)
