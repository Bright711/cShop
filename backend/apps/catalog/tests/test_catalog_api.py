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
        self.assertEqual(response.data["results"][0]["condition"], "new")

        self.product.is_active = False
        self.product.save(update_fields=("is_active",))
        hidden = self.client.get("/api/products/")
        self.assertEqual(hidden.data["count"], 0)

    def test_store_page_can_resolve_store_by_username_and_filter_its_products(self):
        other_store = Store.objects.create(
            owner=self.other_owner, name="Other Shop", username="other-shop",
            email="other@example.com", status=Store.Status.APPROVED, is_active=True,
        )
        Product.objects.create(
            store=other_store, category=self.category, name="Other Headphones",
            slug="other-headphones", sku="OTHER-001", description="Another product.",
            mrp=Decimal("125.00"), price=Decimal("100.00"), stock_quantity=2,
        )

        store_response = self.client.get("/api/stores/by-username/audio-shop/")
        products_response = self.client.get("/api/products/?store=audio-shop")

        self.assertEqual(store_response.status_code, 200, store_response.data)
        self.assertEqual(store_response.data["id"], str(self.store.id))
        self.assertEqual(products_response.status_code, 200, products_response.data)
        self.assertEqual(products_response.data["count"], 1)
        self.assertEqual(products_response.data["results"][0]["id"], str(self.product.id))

    def test_merchant_store_endpoint_returns_the_current_owners_store(self):
        other_store = Store.objects.create(
            owner=self.other_owner, name="A Different Store", username="different-store",
            email="different@example.com", status=Store.Status.APPROVED, is_active=True,
        )
        self.client.force_authenticate(self.owner)

        response = self.client.get("/api/stores/mine/")

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["id"], str(self.store.id))
        self.assertEqual(response.data["name"], "Audio Shop")
        self.assertNotEqual(response.data["id"], str(other_store.id))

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
            "stock_quantity": 6, "condition": "used",
        }, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        self.assertTrue(created.data["sku"].startswith("GC-"))
        self.assertEqual(created.data["condition"], "used")

    def test_seller_cannot_modify_another_store_product(self):
        self.client.force_authenticate(self.other_owner)
        response = self.client.patch(f"/api/products/{self.product.id}/", {"price": "90.00"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.product.refresh_from_db()
        self.assertEqual(self.product.price, Decimal("100.00"))

    def test_merchant_catalog_and_inventory_lists_have_different_scopes(self):
        other_store = Store.objects.create(
            owner=self.other_owner, name="Other Shop", username="other-shop",
            email="other@example.com", status=Store.Status.APPROVED, is_active=True,
        )
        other_product = Product.objects.create(
            store=other_store, category=self.category, name="Other Headphones",
            slug="other-headphones", sku="OTHER-001", description="Another product.",
            mrp=Decimal("125.00"), price=Decimal("100.00"), stock_quantity=2,
        )
        self.client.force_authenticate(self.owner)

        catalog = self.client.get("/api/products/")
        inventory = self.client.get("/api/products/mine/")

        self.assertEqual(catalog.status_code, 200)
        catalog_ids = {item["id"] for item in catalog.data["results"]}
        self.assertIn(str(other_product.id), catalog_ids)
        self.assertEqual(inventory.status_code, 200)
        inventory_ids = {item["id"] for item in inventory.data["results"]}
        self.assertIn(str(self.product.id), inventory_ids)
        self.assertNotIn(str(other_product.id), inventory_ids)

    def test_store_applicant_with_pending_store_does_not_list_other_stores_products(self):
        pending_store = Store.objects.create(
            owner=self.customer, name="New Shop", username="new-shop",
            email="new@example.com",
        )
        self.client.force_authenticate(self.customer)

        inventory = self.client.get("/api/products/mine/")
        catalog = self.client.get("/api/products/")

        self.assertEqual(inventory.status_code, 200)
        self.assertEqual(inventory.data["count"], 0)
        self.assertIn(str(self.product.id), {item["id"] for item in catalog.data["results"]})
        self.assertEqual(pending_store.products.count(), 0)

    def test_merchant_can_delete_own_product(self):
        self.client.force_authenticate(self.owner)

        response = self.client.delete(f"/api/products/{self.product.id}/")

        self.assertEqual(response.status_code, 204)
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)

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
        category = Category.objects.get(pk=response.data["id"])
        self.assertEqual(category.store_id, self.store.id)

    def test_merchants_only_list_global_and_own_categories(self):
        other_store = Store.objects.create(
            owner=self.other_owner, name="Other Shop", username="other-shop",
            email="other@example.com", status=Store.Status.APPROVED, is_active=True,
        )
        own_category = Category.objects.create(
            name="Own Category", slug="own-category", store=self.store
        )
        Category.objects.create(name="Other Category", slug="other-category", store=other_store)
        global_category = Category.objects.create(name="General", slug="general")

        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/categories/")

        self.assertEqual(response.status_code, 200)
        listed_ids = {item["id"] for item in response.data["results"]}
        self.assertIn(str(own_category.id), listed_ids)
        self.assertIn(str(global_category.id), listed_ids)
        self.assertNotIn(
            str(Category.objects.get(slug="other-category").id), listed_ids
        )

    def test_merchant_cannot_assign_another_stores_category(self):
        other_store = Store.objects.create(
            owner=self.other_owner, name="Other Shop", username="other-shop",
            email="other@example.com", status=Store.Status.APPROVED, is_active=True,
        )
        other_category = Category.objects.create(
            name="Other Category", slug="other-category", store=other_store
        )
        self.client.force_authenticate(self.owner)

        response = self.client.post("/api/products/", {
            "name": "Restricted Product", "description": "Not allowed.",
            "mrp": "80.00", "price": "75.00",
            "category_id": str(other_category.id), "stock_quantity": 1,
        }, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("category_id", response.data)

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
