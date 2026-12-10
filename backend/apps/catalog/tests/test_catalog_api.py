from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product, Store


User = get_user_model()


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class CatalogApiTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user("seller@example.com", "Secure-test-password-2026!", role="seller")
        self.other_owner = User.objects.create_user("other@example.com", "Secure-test-password-2026!", role="seller")
        self.customer = User.objects.create_user("buyer@example.com", "Secure-test-password-2026!")
        self.category = Category.objects.create(name="Audio", slug="audio")
        self.store = Store.objects.create(
            owner=self.owner, name="Audio Shop", username="audio-shop", email="shop@example.com",
            status=Store.Status.APPROVED, is_active=True,
        )
        self.product = Product.objects.create(
            store=self.store, category=self.category, name="Studio Headphones", slug="studio-headphones",
            sku="AUDIO-001", description="Clear sound.", mrp=Decimal("125.00"),
            price=Decimal("100.00"), stock_quantity=4,
        )

    def test_public_catalog_search_and_filters_return_only_active_products(self):
        response = self.client.get("/api/products/?search=headphones&category=audio&min_price=50&max_price=100")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], str(self.product.id))
        self.assertEqual(response.data["results"][0]["price"], "100.00")

        self.product.is_active = False
        self.product.save(update_fields=("is_active",))
        hidden = self.client.get("/api/products/")
        self.assertEqual(hidden.data["count"], 0)

    def test_customer_cannot_create_products_and_owner_can(self):
        self.client.force_authenticate(self.customer)
        denied = self.client.post("/api/products/", {
            "name": "Unauthorized", "description": "No", "mrp": "10.00",
            "price": "10.00", "category_id": str(self.category.id),
        }, format="json")
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(self.owner)
        created = self.client.post("/api/products/", {
            "name": "Wireless Earbuds", "description": "Lightweight.",
            "mrp": "80.00", "price": "75.00", "category_id": str(self.category.id),
            "stock_quantity": 6,
        }, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        self.assertTrue(created.data["sku"].startswith("GC-"))

    def test_seller_cannot_modify_another_store_product(self):
        self.client.force_authenticate(self.other_owner)
        response = self.client.patch(f"/api/products/{self.product.id}/", {"price": "90.00"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.product.refresh_from_db()
        self.assertEqual(self.product.price, Decimal("100.00"))

    def test_admin_can_create_category_and_product_delete_archives(self):
        admin = User.objects.create_superuser("admin@example.com", "Secure-test-password-2026!")
        self.client.force_authenticate(admin)
        category = self.client.post("/api/categories/", {"name": "Home", "slug": "home"}, format="json")
        self.assertEqual(category.status_code, 201)

        response = self.client.delete(f"/api/products/{self.product.id}/")
        self.assertEqual(response.status_code, 204)
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)

    def test_approved_merchant_can_create_category_with_generated_slug(self):
        self.client.force_authenticate(self.owner)
        response = self.client.post(
            "/api/categories/",
            {"name": "Phone Accessories", "description": "Covers and chargers."},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["slug"], "phone-accessories")

    def test_customer_cannot_create_category(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/categories/",
            {"name": "Customer Category"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_store_application_requires_authentication(self):
        self.client.force_authenticate(None)
        response = self.client.post(
            "/api/stores/",
            {
                "name": "New Shop",
                "username": "new-shop",
                "description": "A store application.",
                "email": "new-shop@example.com",
                "contact": "123456789",
                "address": "Main Street",
            },
            format="json",
        )
        self.assertIn(response.status_code, (401, 403))
