from http import HTTPStatus
from rest_framework.response import Response
from rest_framework.views import exception_handler


class ApiError(Exception):
    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(message)


def custom_exception_handler(exc, context):
    if isinstance(exc, ApiError):
        try:
            reason = HTTPStatus(exc.status_code).phrase
        except ValueError:
            reason = "Error"
        return Response(
            {
                "status": exc.status_code,
                "error": reason,
                "message": exc.message,
                "details": exc.message,
            },
            status=exc.status_code,
        )

    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        if isinstance(detail, dict) and "detail" in detail:
            msg = str(detail["detail"])
        elif isinstance(detail, list) and detail:
            msg = str(detail[0])
        else:
            msg = str(detail)
        try:
            reason = HTTPStatus(response.status_code).phrase
        except ValueError:
            reason = "Error"
        response.data = {
            "status": response.status_code,
            "error": reason,
            "message": msg,
            "details": msg,
        }
        return response

    return Response(
        {
            "status": 500,
            "error": "Internal Server Error",
            "message": str(exc) or "Unexpected error occurred",
            "details": str(exc) or "Unexpected error occurred",
        },
        status=500,
    )
