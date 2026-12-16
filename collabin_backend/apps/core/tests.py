from datetime import timedelta
from unittest.mock import MagicMock, patch
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.projects.models import Project
from apps.users.models import CollabUser


@override_settings(AUTO_VERIFY_EMAIL=False, EMAIL_HOST="")
class CollabinApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def _register_and_verify(self, email: str, nama: str, password: str = "secret123", username: str = ""):
        res = self.client.post(
            "/api/v1/users/register",
            {"email": email, "namaLengkap": nama, "password": password, "username": username},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()["data"]
        token = data["token"]
        verify_token = data.get("verificationToken")
        if verify_token:
            v_res = self.client.post("/api/v1/users/verify-email", {"token": verify_token}, format="json")
            self.assertEqual(v_res.status_code, 200)
        return data["userId"], token

    def test_uc1_uc2_auth_register_verify_login_reset_password(self):
        # Register & duplicate email check
        uid, token = self._register_and_verify("alice@example.com", "Alice", "pass1234", "alice_dev")
        dup = self.client.post(
            "/api/v1/users/register",
            {"email": "alice@example.com", "namaLengkap": "Alice2", "password": "pass1234"},
            format="json",
        )
        self.assertEqual(dup.status_code, 409)

        # Login success & wrong password
        bad_login = self.client.post("/api/v1/users/login", {"email": "alice@example.com", "password": "wrong"}, format="json")
        self.assertEqual(bad_login.status_code, 401)
        ok_login = self.client.post("/api/v1/users/login", {"email": "alice@example.com", "password": "pass1234"}, format="json")
        self.assertEqual(ok_login.status_code, 200)
        self.assertIn("token", ok_login.json()["data"])

        # Change password (old + new)
        chg = self.client.post(
            "/api/v1/users/change-password",
            {"oldPassword": "pass1234", "newPassword": "newpass123"},
            HTTP_AUTHORIZATION=f"Bearer {token}",
            format="json",
        )
        self.assertEqual(chg.status_code, 200)

        # Forgot + reset password
        fp = self.client.post("/api/v1/users/forgot-password", {"email": "alice@example.com"}, format="json")
        self.assertEqual(fp.status_code, 200)
        reset_tok = fp.json()["data"]["resetToken"]
        rp = self.client.post("/api/v1/users/reset-password", {"token": reset_tok, "newPassword": "resetpass99"}, format="json")
        self.assertEqual(rp.status_code, 200)

        final_login = self.client.post("/api/v1/users/login", {"email": "alice@example.com", "password": "resetpass99"}, format="json")
        self.assertEqual(final_login.status_code, 200)

    def test_uc3_uc4_uc5_uc6_uc9_uc11_full_project_collab_rating_flow(self):
        owner_id, owner_tok = self._register_and_verify("owner@example.com", "Owner User", username="owner_u")
        collab_id, collab_tok = self._register_and_verify("dev@example.com", "Dev User", username="dev_u")

        # Update collaborator skills & profession (UC #3)
        upd = self.client.patch(
            "/api/v1/update/users/current",
            {
                "posisiSaatIni": "Fullstack Engineer",
                "keahlian": ["Django", "Next.js"],
                "github": "https://github.com/dev_u",
            },
            HTTP_AUTHORIZATION=f"Bearer {collab_tok}",
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["data"]["posisiSaatIni"], "Fullstack Engineer")

        # Search user by skill tag & username (UC #3)
        search_res = self.client.get("/api/v1/search?query=Django", HTTP_AUTHORIZATION=f"Bearer {owner_tok}")
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(len(search_res.json()["data"]["users"]), 1)

        # Create PUBLIC and PRIVATE projects (UC #5)
        deadline = (timezone.now() + timedelta(days=10)).isoformat()
        pub_res = self.client.post(
            "/api/v1/create/projects",
            {
                "title": "Public Collab App",
                "description": "Web app with Django",
                "category": ["Web Dev"],
                "requiredSkills": ["Django"],
                "visibility": "PUBLIC",
                "deadline": deadline,
            },
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(pub_res.status_code, 200)
        pub_id = pub_res.json()["data"]["id"]

        priv_res = self.client.post(
            "/api/v1/create/projects",
            {
                "title": "Secret Internal App",
                "description": "Private only",
                "category": ["Backend"],
                "visibility": "PRIVATE",
            },
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(priv_res.status_code, 200)

        # Collaborator sees ONLY public project in marketplace, and empty in /users/projects
        mkt = self.client.get("/api/v1/projects", HTTP_AUTHORIZATION=f"Bearer {collab_tok}")
        self.assertEqual([p["title"] for p in mkt.json()["data"]], ["Public Collab App"])

        my_projs = self.client.get("/api/v1/users/projects", HTTP_AUTHORIZATION=f"Bearer {collab_tok}")
        self.assertEqual(my_projs.json()["data"], [])

        # Collaborator requests to join (UC #4 -> #9)
        req_res = self.client.post(
            f"/api/v1/collaboration/request/{pub_id}",
            {"role": "Backend Django"},
            HTTP_AUTHORIZATION=f"Bearer {collab_tok}",
            format="json",
        )
        self.assertEqual(req_res.status_code, 200)

        # Owner accepts
        acc_res = self.client.post(
            "/api/v1/collaboration/action",
            {"projectId": pub_id, "userId": collab_id, "action": "ACCEPT"},
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(acc_res.status_code, 200)
        self.assertEqual(acc_res.json()["data"]["status"], "accepted")

        # Complete project (UC #6/#9)
        comp_res = self.client.post(
            f"/api/v1/collaboration/project/{pub_id}/complete",
            {},
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(comp_res.json()["data"]["status"], "COMPLETED")

        # Owner rates collaborator (UC #11)
        rate_res = self.client.post(
            "/api/v1/ratings",
            {"projectId": pub_id, "ratedUserId": collab_id, "ratingValue": 5, "review": "Mantap!"},
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(rate_res.status_code, 200)

        # Duplicate rating blocked
        dup_rate = self.client.post(
            "/api/v1/ratings",
            {"projectId": pub_id, "ratedUserId": collab_id, "ratingValue": 4},
            HTTP_AUTHORIZATION=f"Bearer {owner_tok}",
            format="json",
        )
        self.assertEqual(dup_rate.status_code, 409)

        # Team activity logs visible to collaborator too (UC #7) & recap (UC #13)
        logs_res = self.client.get("/api/v1/activity-logs", HTTP_AUTHORIZATION=f"Bearer {collab_tok}")
        self.assertEqual(logs_res.status_code, 200)
        self.assertGreaterEqual(len(logs_res.json()["data"]), 2)

        recap_res = self.client.get("/api/v1/activity-logs/recap", HTTP_AUTHORIZATION=f"Bearer {owner_tok}")
        self.assertEqual(recap_res.status_code, 200)
        self.assertEqual(recap_res.json()["data"]["ownedProjectsCount"], 2)

    def test_uc8_uc10_uc12_calendar_notifications_portfolio_chat(self):
        _, tok = self._register_and_verify("user@example.com", "Tester")

        # Portfolio CRUD (UC #12)
        bad_port = self.client.post("/api/v1/create/portfolio", {"description": "No title"}, HTTP_AUTHORIZATION=f"Bearer {tok}", format="json")
        self.assertEqual(bad_port.status_code, 400)

        port = self.client.post(
            "/api/v1/create/portfolio",
            {"title": "Collab Web", "description": "Portfolio desc", "fileUrl": "https://example.com"},
            HTTP_AUTHORIZATION=f"Bearer {tok}",
            format="json",
        )
        self.assertEqual(port.status_code, 200)

        # Calendar / Task CRUD (UC #8)
        ev = self.client.post(
            "/api/v1/calendar",
            {"title": "Sprint Review", "deadline": (timezone.now() + timedelta(days=2)).isoformat(), "progress": 20},
            HTTP_AUTHORIZATION=f"Bearer {tok}",
            format="json",
        )
        self.assertEqual(ev.status_code, 200)
        ev_id = ev.json()["data"]["eventId"]

        upd = self.client.patch(
            f"/api/v1/calendar/{ev_id}",
            {"progress": 100, "notes": "Selesai"},
            HTTP_AUTHORIZATION=f"Bearer {tok}",
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertTrue(upd.json()["data"]["isDone"])

        hist = self.client.get("/api/v1/calendar/history", HTTP_AUTHORIZATION=f"Bearer {tok}")
        self.assertEqual(len(hist.json()["data"]), 1)

        # Notifications (UC #10)
        notifs = self.client.get("/api/v1/notifications", HTTP_AUTHORIZATION=f"Bearer {tok}")
        self.assertEqual(notifs.status_code, 200)

    @override_settings(OTP_DEV_PREVIEW=True, TWILIO_ACCOUNT_SID="", SMS_WEBHOOK_URL="")
    def test_otp_registration_and_login_with_phone_and_gmail(self):
        # 1. Auth config endpoint
        cfg = self.client.get("/api/v1/auth/config")
        self.assertEqual(cfg.status_code, 200)
        self.assertIn("googleClientId", cfg.json()["data"])

        # 2. Register with phone number (SMS OTP)
        reg_phone = self.client.post(
            "/api/v1/users/register",
            {
                "namaLengkap": "Siti SMS",
                "phoneNumber": "081234567890",
                "requireOtp": True,
                "otpChannel": "sms",
            },
            format="json",
        )
        self.assertEqual(reg_phone.status_code, 200, reg_phone.content)
        phone_data = reg_phone.json()["data"]
        self.assertTrue(phone_data["requiresOtp"])
        self.assertEqual(phone_data["channel"], "sms")
        self.assertEqual(phone_data["identifier"], "+6281234567890")
        otp_code = phone_data["otpPreview"]

        # Wrong OTP rejected
        bad_otp = self.client.post(
            "/api/v1/users/verify-otp",
            {"identifier": "081234567890", "otp": "000000"},
            format="json",
        )
        self.assertEqual(bad_otp.status_code, 400)

        # Correct OTP verifies and issues token
        ok_otp = self.client.post(
            "/api/v1/users/verify-otp",
            {"identifier": "081234567890", "otp": otp_code},
            format="json",
        )
        self.assertEqual(ok_otp.status_code, 200, ok_otp.content)
        self.assertIn("token", ok_otp.json()["data"])
        self.assertEqual(ok_otp.json()["data"]["phoneNumber"], "+6281234567890")

        # 3. Passwordless OTP login via SMS
        send_login = self.client.post(
            "/api/v1/users/otp/send",
            {"identifier": "+6281234567890", "purpose": "login"},
            format="json",
        )
        self.assertEqual(send_login.status_code, 200)
        login_otp = send_login.json()["data"]["otpPreview"]
        verify_login = self.client.post(
            "/api/v1/users/verify-otp",
            {"identifier": "+6281234567890", "otp": login_otp},
            format="json",
        )
        self.assertEqual(verify_login.status_code, 200)
        self.assertIn("token", verify_login.json()["data"])

        # 4. Register with Gmail + password + OTP, then login with password + OTP
        reg_mail = self.client.post(
            "/api/v1/users/register",
            {
                "namaLengkap": "Budi Gmail",
                "email": "budi@gmail.com",
                "password": "password123",
                "requireOtp": True,
                "otpChannel": "email",
            },
            format="json",
        )
        self.assertEqual(reg_mail.status_code, 200)
        mail_otp = reg_mail.json()["data"]["otpPreview"]
        ok_mail = self.client.post(
            "/api/v1/users/verify-otp",
            {"identifier": "budi@gmail.com", "otp": mail_otp},
            format="json",
        )
        self.assertEqual(ok_mail.status_code, 200)

        login_step1 = self.client.post(
            "/api/v1/users/login",
            {"identifier": "budi@gmail.com", "password": "password123", "requireOtp": True},
            format="json",
        )
        self.assertEqual(login_step1.status_code, 200)
        self.assertTrue(login_step1.json()["data"]["requiresOtp"])
        login_step2 = self.client.post(
            "/api/v1/users/verify-otp",
            {"identifier": "budi@gmail.com", "otp": login_step1.json()["data"]["otpPreview"]},
            format="json",
        )
        self.assertEqual(login_step2.status_code, 200)
        self.assertIn("token", login_step2.json()["data"])

    @override_settings(
        OTP_DEV_PREVIEW=False,
        TWILIO_ACCOUNT_SID="",
        SMS_WEBHOOK_URL="https://api.fonnte.com/send",
        SMS_API_TOKEN="fonnte-test-token",
    )
    @patch("apps.users.services.requests.post")
    def test_fonnte_webhook_otp_payload_and_error_handling(self, mock_post):
        ok_resp = MagicMock()
        ok_resp.status_code = 200
        ok_resp.json.return_value = {"status": True, "detail": "success"}
        mock_post.return_value = ok_resp

        reg = self.client.post(
            "/api/v1/users/register",
            {
                "namaLengkap": "Fonnte User",
                "phoneNumber": "081234567890",
                "requireOtp": True,
                "otpChannel": "sms",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 200, reg.content)
        self.assertEqual(reg.json()["data"]["deliveredVia"], "sms")
        self.assertNotIn("otpPreview", reg.json()["data"])

        _, kwargs = mock_post.call_args
        self.assertEqual(kwargs["headers"]["Authorization"], "fonnte-test-token")
        self.assertEqual(kwargs["json"]["target"], "6281234567890")
        self.assertEqual(kwargs["json"]["countryCode"], "0")

        fail_resp = MagicMock()
        fail_resp.status_code = 200
        fail_resp.text = '{"status": false, "reason": "target invalid"}'
        fail_resp.json.return_value = {"status": False, "reason": "target invalid"}
        mock_post.return_value = fail_resp

        bad = self.client.post(
            "/api/v1/users/otp/send",
            {"identifier": "081234567890", "channel": "sms"},
            format="json",
        )
        self.assertEqual(bad.status_code, 502)

    def test_demo_account_login_skips_otp_even_when_require_otp_true(self):
        from apps.core.auth import hash_password

        CollabUser.objects.create(
            nama_lengkap="Dimas Demo",
            username="dimas_demo_test",
            email="dimas@collabin.dev",
            password=hash_password("password123"),
            is_verified=True,
            provider="manual",
        )
        res = self.client.post(
            "/api/v1/users/login",
            {"identifier": "dimas@collabin.dev", "password": "password123", "requireOtp": True},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()["data"]
        self.assertIn("token", data)
        self.assertFalse(data.get("requiresOtp", False))
