"""End-to-end checks for the persistent owner account and content controls."""

import os
import tempfile
import unittest


database_file = tempfile.NamedTemporaryFile(prefix="tnmla-admin-test-", suffix=".sqlite", delete=False)
database_file.close()
os.environ["DATABASE_URL_OVERRIDE"] = f"sqlite:///{database_file.name}"
os.environ["ADMIN_TOKEN_SECRET"] = "test-only-token-secret"
os.environ["ADMIN_RECOVERY_CODE"] = "Test-Recovery@2026"
os.environ["ADMIN_RECOVERY_HINT"] = "Test-only recovery hint"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


class AdminControlTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)

    def test_admin_workspace_sections_are_available(self):
        login = self.client.post(
            "/api/admin/login",
            json={"email": "admin@tnmla.local", "password": "Admin@12345"},
        )
        self.assertEqual(login.status_code, 200, login.text)
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        overview = self.client.get("/api/admin/overview", headers=headers)
        self.assertEqual(overview.status_code, 200, overview.text)
        self.assertTrue({
            "total_constituencies",
            "serving_members",
            "vacant_seats",
            "contact_ready",
            "source_files",
            "recorded_updates",
        }.issubset(overview.json()))

        mlas = self.client.get("/api/admin/mlas", headers=headers)
        removed = self.client.get("/api/admin/removed", headers=headers)
        updates = self.client.get("/api/admin/updates", headers=headers)
        settings = self.client.get("/api/admin/settings", headers=headers)
        for response in (mlas, removed, updates, settings):
            self.assertEqual(response.status_code, 200, response.text)

        sources = self.client.get("/api/admin/sources", headers=headers)
        self.assertEqual(sources.status_code, 200, sources.text)
        self.assertGreaterEqual(len(sources.json()), 1)
        source_detail = self.client.get(
            f"/api/admin/sources/{sources.json()[0]['key']}",
            headers=headers,
        )
        self.assertEqual(source_detail.status_code, 200, source_detail.text)

    def test_recovery_code_resets_password_and_persists(self):
        hint = self.client.get("/api/admin/recovery-hint")
        self.assertEqual(hint.status_code, 200, hint.text)
        self.assertEqual(hint.json()["hint"], "Test-only recovery hint")
        recovered = self.client.post("/api/admin/recover", json={
            "email": "owner@example.test",
            "recovery_code": "Test-Recovery@2026",
            "new_password": "Recovered@123",
            "confirm_password": "Recovered@123",
        })
        self.assertEqual(recovered.status_code, 200, recovered.text)
        self.assertIn("access_token", recovered.json())
        new_login = self.client.post("/api/admin/login", json={
            "email": "owner@example.test", "password": "Recovered@123",
        })
        self.assertEqual(new_login.status_code, 200, new_login.text)

    def test_owner_account_and_record_lifecycle(self):
        login = self.client.post(
            "/api/admin/login",
            json={"email": "admin@tnmla.local", "password": "Admin@12345"},
        )
        self.assertEqual(login.status_code, 200, login.text)
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        created = self.client.post(
            "/api/admin/mlas",
            headers=headers,
            json={
                "id": 999,
                "name": "Integration Test",
                "district": "Test District",
                "seat_status": "Serving",
                "reservation": "General",
                "official_member_name": "Test Member",
                "mla_name": "Test Member",
                "party": "TEST",
            },
        )
        self.assertEqual(created.status_code, 201, created.text)
        self.assertEqual(self.client.get("/api/mlas/999").status_code, 200)

        removed = self.client.request(
            "DELETE",
            "/api/admin/mlas/999",
            headers=headers,
            json={"current_password": "Admin@12345", "confirmation": "REMOVE 999"},
        )
        self.assertEqual(removed.status_code, 200, removed.text)
        self.assertEqual(self.client.get("/api/mlas/999").status_code, 404)
        self.assertEqual(len(self.client.get("/api/admin/removed", headers=headers).json()), 1)

        restored = self.client.post("/api/admin/mlas/999/restore", headers=headers)
        self.assertEqual(restored.status_code, 200, restored.text)
        self.assertEqual(self.client.get("/api/mlas/999").status_code, 200)

        profile = self.client.put(
            "/api/admin/settings/profile",
            headers=headers,
            json={
                "display_name": "Directory Owner",
                "email": "owner@example.test",
                "current_password": "Admin@12345",
            },
        )
        self.assertEqual(profile.status_code, 200, profile.text)
        self.assertEqual(self.client.get("/api/admin/me", headers=headers).status_code, 401)
        token = profile.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        password = self.client.put(
            "/api/admin/settings/password",
            headers=headers,
            json={
                "current_password": "Admin@12345",
                "new_password": "NewOwner@123",
                "confirm_password": "NewOwner@123",
            },
        )
        self.assertEqual(password.status_code, 200, password.text)
        self.assertEqual(self.client.get("/api/admin/me", headers=headers).status_code, 401)
        new_login = self.client.post(
            "/api/admin/login",
            json={"email": "owner@example.test", "password": "NewOwner@123"},
        )
        self.assertEqual(new_login.status_code, 200, new_login.text)
        self.assertEqual(new_login.json()["admin"]["name"], "Directory Owner")


if __name__ == "__main__":
    unittest.main()
