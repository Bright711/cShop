from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APITestCase


User = get_user_model()


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AuthenticationApiTests(APITestCase):
    def test_registration_hashes_password_and_returns_access_token(self):
        response = self.client.post("/api/auth/register/", {
            "name": "Taylor Customer",
            "email": "TAYLOR@example.com",
            "password": "Secure-test-password-2026!",
            "phone_number": "+254700000000",
        })

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email="taylor@example.com")
        self.assertNotEqual(user.password, "Secure-test-password-2026!")
        self.assertTrue(user.check_password("Secure-test-password-2026!"))
        self.assertIn("access", response.data)
        self.assertTrue(response.cookies["gocart_refresh"]["httponly"])
        self.assertEqual(response.data["user"]["role"], User.Role.CUSTOMER)

    def test_login_and_refresh_use_httponly_refresh_cookie(self):
        user = User.objects.create_user(
            "customer@example.com", "Secure-test-password-2026!", first_name="Customer"
        )
        login = self.client.post("/api/auth/login/", {
            "email": user.email,
            "password": "Secure-test-password-2026!",
        })
        self.assertEqual(login.status_code, 200)

        refresh = self.client.post("/api/auth/token/refresh/")
        self.assertEqual(refresh.status_code, 200)
        self.assertIn("access", refresh.data)
        self.assertNotIn("refresh", refresh.data)

    def test_invalid_login_does_not_issue_refresh_cookie(self):
        response = self.client.post("/api/auth/login/", {
            "email": "missing@example.com",
            "password": "wrong-password",
        })
        self.assertEqual(response.status_code, 400)
        self.assertNotIn("gocart_refresh", response.cookies)

    def test_logout_blacklists_refresh_token(self):
        User.objects.create_user("logout@example.com", "Secure-test-password-2026!")
        self.client.post("/api/auth/login/", {
            "email": "logout@example.com",
            "password": "Secure-test-password-2026!",
        })
        logout = self.client.post("/api/auth/logout/")
        self.assertEqual(logout.status_code, 204)
        refresh = self.client.post("/api/auth/token/refresh/")
        self.assertEqual(refresh.status_code, 401)

    def test_password_endpoints_reject_malformed_fields_with_validation_errors(self):
        user = User.objects.create_user("password@example.com", "Secure-test-password-2026!")
        self.client.force_authenticate(user)

        change = self.client.post("/api/auth/password/change/", {
            "current_password": [],
            "new_password": [],
        }, format="json")
        self.assertEqual(change.status_code, 400)

        reset = self.client.post("/api/auth/password/reset/confirm/", {
            "uid": [],
            "token": {},
            "new_password": [],
        }, format="json")
        self.assertEqual(reset.status_code, 400)

    def test_password_reset_revokes_existing_refresh_tokens(self):
        user = User.objects.create_user("reset@example.com", "Secure-test-password-2026!")
        login = self.client.post("/api/auth/login/", {
            "email": user.email,
            "password": "Secure-test-password-2026!",
        })
        self.assertEqual(login.status_code, 200)

        response = self.client.post("/api/auth/password/reset/confirm/", {
            "uid": urlsafe_base64_encode(force_bytes(user.pk)),
            "token": default_token_generator.make_token(user),
            "new_password": "Different-secure-password-2026!",
        }, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.cookies["gocart_refresh"]["max-age"], 0)
        self.assertEqual(self.client.post("/api/auth/token/refresh/").status_code, 401)
