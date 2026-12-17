from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product, Store
from apps.commerce.models import Address, Cart, CartItem, ContactMessage, Coupon, Fulfillment, Order, OrderItem, Wishlist, WishlistItem


User = get_user_model()


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class CommerceApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("buyer@example.com", "Secure-test-password-2026!")
        self.other_user = User.objects.create_user("other-buyer@example.com", "Secure-test-password-2026!")
        self.owner = User.objects.create_user("seller@example.com", "Secure-test-password-2026!", role="seller")
        self.category = Category.objects.create(name="Audio", slug="audio")
        self.store = Store.objects.create(
            owner=self.owner, name="Audio Shop", username="audio-shop", email="shop@example.com",
            status=Store.Status.APPROVED, is_active=True,
        )
        self.product = Product.objects.create(
            store=self.store, category=self.category, name="Headphones", slug="headphones",
            sku="AUDIO-001", description="Wireless headphones.", mrp=Decimal("100.00"),
            price=Decimal("80.00"), stock_quantity=5,
        )
        self.address = Address.objects.create(
            user=self.user, name="Taylor", email=self.user.email, street="Main Road",
            city="Nairobi", state="Nairobi County", zip="00100", country="Kenya",
            phone="+254700000000", is_default=True,
        )
        self.client.force_authenticate(self.user)

    def add_to_cart(self, quantity=1):
        return self.client.post("/api/cart/items/", {
            "product_id": str(self.product.id), "quantity": quantity,
        }, format="json")

    def checkout(self, key="checkout-first", **overrides):
        data = {
            "address_id": str(self.address.id),
            "payment_method": "COD",
        }
        data.update(overrides)
        return self.client.post(
            "/api/orders/checkout/", data, format="json",
            HTTP_IDEMPOTENCY_KEY=key,
        )

    def test_checkout_preflight_allows_idempotency_key_header(self):
        response = self.client.options(
            "/api/orders/checkout/",
            HTTP_ORIGIN="http://localhost:5173",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type,idempotency-key",
        )
        self.assertEqual(response.status_code, 200)
        allowed_headers = response["Access-Control-Allow-Headers"].lower()
        self.assertIn("idempotency-key", allowed_headers)

    def test_contact_message_is_saved_and_admin_can_update_status(self):
        self.client.force_authenticate(None)
        response = self.client.post(
            "/api/contact/",
            {
                "full_name": "Casey Buyer",
                "email": "casey@example.com",
                "phone_number": "",
                "subject": "Order question",
                "message": "I have a question about a recent order.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        message = ContactMessage.objects.get()

        forbidden = self.client.get("/api/admin/contact-messages/")
        self.assertIn(forbidden.status_code, (401, 403))

        admin = User.objects.create_superuser(
            "admin-contact@example.com", "Secure-test-password-2026!"
        )
        self.client.force_authenticate(admin)
        listing = self.client.get("/api/admin/contact-messages/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["results"][0]["id"], message.id)

        updated = self.client.patch(
            f"/api/admin/contact-messages/{message.id}/",
            {"status": ContactMessage.Status.RESOLVED},
            format="json",
        )
        self.assertEqual(updated.status_code, 200, updated.data)
        message.refresh_from_db()
        self.assertEqual(message.status, ContactMessage.Status.RESOLVED)

    def test_contact_message_rejects_invalid_required_fields(self):
        self.client.force_authenticate(None)
        response = self.client.post(
            "/api/contact/",
            {"full_name": "", "email": "not-an-email", "subject": "", "message": ""},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(ContactMessage.objects.exists())

    def test_cart_add_update_and_stock_validation(self):
        first = self.add_to_cart()
        self.assertEqual(first.status_code, 201, first.data)
        self.assertEqual(first.data["total_quantity"], 1)
        self.assertEqual(first.data["subtotal"], "80.00")

        item_id = first.data["items"][0]["id"]
        second = self.add_to_cart()
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.data["items"][0]["quantity"], 2)

        too_many = self.client.patch(f"/api/cart/items/{item_id}/", {"quantity": 6}, format="json")
        self.assertEqual(too_many.status_code, 400)
        valid = self.client.patch(f"/api/cart/items/{item_id}/", {"quantity": 3}, format="json")
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(valid.data["subtotal"], "240.00")

    def test_checkout_recalculates_prices_snapshots_address_and_prevents_duplicate_order(self):
        self.add_to_cart(quantity=2)
        self.product.price = Decimal("90.00")
        self.product.save(update_fields=("price",))
        response = self.checkout()
        self.assertEqual(response.status_code, 201, response.data)
        order = Order.objects.get()
        self.assertEqual(order.subtotal, Decimal("180.00"))
        self.assertEqual(order.total_amount, Decimal("180.00"))
        self.assertEqual(order.items.get().unit_price, Decimal("90.00"))
        self.assertEqual(order.shipping_address["street"], "Main Road")
        self.assertEqual(order.fulfillments.count(), 1)
        self.assertEqual(self.product.__class__.objects.get(pk=self.product.pk).stock_quantity, 3)
        self.assertFalse(Cart.objects.get(user=self.user).items.exists())

        retry = self.checkout()
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(Order.objects.count(), 1)

    def test_checkout_stock_failure_rolls_back_order_and_inventory(self):
        self.add_to_cart(quantity=4)
        Product.objects.filter(pk=self.product.pk).update(stock_quantity=2)
        response = self.checkout()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock_quantity, 2)

    def test_checkout_requires_own_address_and_nonempty_cart(self):
        response = self.checkout()
        self.assertEqual(response.status_code, 400)
        foreign_address = Address.objects.create(
            user=self.other_user, name="Other", email=self.other_user.email, street="Other Road",
            city="Nairobi", state="Nairobi", zip="00100", country="Kenya", phone="0700000000",
        )
        self.add_to_cart()
        response = self.checkout(address_id=str(foreign_address.id))
        self.assertEqual(response.status_code, 404)
        self.assertEqual(Order.objects.count(), 0)

    def test_coupon_discount_is_applied_from_database_values(self):
        self.add_to_cart(quantity=2)
        now = timezone.now()
        Coupon.objects.create(
            code="SAVE10", description="10% off", discount_type=Coupon.DiscountType.PERCENT,
            discount_value=Decimal("10"), minimum_order_amount=Decimal("100"),
            valid_from=now - timedelta(days=1), valid_until=now + timedelta(days=1),
        )
        preview = self.client.post("/api/coupons/validate/", {"code": "save10"}, format="json")
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.data["discount_amount"], Decimal("16.00"))
        response = self.checkout(coupon_code="SAVE10")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["discount"], "16.00")
        self.assertEqual(response.data["total"], "144.00")
        self.assertEqual(Coupon.objects.get(code="SAVE10").usage_count, 1)

    def test_coupon_preview_rounding_matches_checkout(self):
        self.product.price = Decimal("0.05")
        self.product.mrp = Decimal("0.05")
        self.product.save(update_fields=("price", "mrp"))
        self.add_to_cart()
        now = timezone.now()
        Coupon.objects.create(
            code="HALFCENT", discount_type=Coupon.DiscountType.PERCENT,
            discount_value=Decimal("10"), minimum_order_amount=Decimal("0"),
            valid_from=now - timedelta(days=1), valid_until=now + timedelta(days=1),
        )

        preview = self.client.post("/api/coupons/validate/", {"code": "HALFCENT"}, format="json")
        order = self.checkout(coupon_code="HALFCENT")

        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.data["discount_amount"], Decimal("0.01"))
        self.assertEqual(order.status_code, 201, order.data)
        self.assertEqual(order.data["discount"], "0.01")

    def test_customer_cannot_read_other_users_order_and_cancellation_restores_stock_once(self):
        self.add_to_cart(quantity=2)
        order = self.checkout().data
        self.client.force_authenticate(self.other_user)
        response = self.client.get(f"/api/orders/{order['id']}/")
        self.assertEqual(response.status_code, 404)
        self.client.force_authenticate(self.user)

        cancelled = self.client.post(f"/api/orders/{order['id']}/cancel/")
        self.assertEqual(cancelled.status_code, 200, cancelled.data)
        self.assertEqual(cancelled.data["status"], Order.Status.CANCELLED)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock_quantity, 5)
        again = self.client.post(f"/api/orders/{order['id']}/cancel/")
        self.assertEqual(again.status_code, 400)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock_quantity, 5)

    def test_customer_cannot_cancel_while_mpesa_payment_is_pending(self):
        self.add_to_cart()
        order_data = self.checkout(payment_method="MPESA").data
        response = self.client.post(f"/api/orders/{order_data['id']}/cancel/")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.get(pk=order_data["id"]).status, Order.Status.PENDING)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock_quantity, 4)

    def test_wishlist_is_private_and_duplicate_items_are_not_created(self):
        first = self.client.post("/api/wishlist/items/", {"product_id": str(self.product.id)}, format="json")
        second = self.client.post("/api/wishlist/items/", {"product_id": str(self.product.id)}, format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(WishlistItem.objects.count(), 1)
        self.client.force_authenticate(self.other_user)
        self.assertEqual(self.client.get("/api/wishlist/").data, [])
        self.assertFalse(WishlistItem.objects.filter(wishlist__user=self.other_user).exists())

    def test_seller_dashboard_and_fulfillment_workflow_are_store_scoped(self):
        self.add_to_cart()
        self.checkout()
        self.client.force_authenticate(self.owner)

        dashboard = self.client.get("/api/store/dashboard/")
        self.assertEqual(dashboard.status_code, 200, dashboard.data)
        self.assertEqual(dashboard.data["storeUsername"], self.store.username)
        self.assertEqual(dashboard.data["totalOrders"], 1)
        self.assertEqual(dashboard.data["cashOnDeliveryDue"], Decimal("80.00"))

        listings = self.client.get("/api/store/orders/")
        self.assertEqual(listings.status_code, 200, listings.data)
        fulfillment = listings.data[0]
        self.assertEqual(fulfillment["orderItems"][0]["product_name"], self.product.name)
        update = self.client.patch(
            f"/api/store/orders/{fulfillment['fulfillment_id']}/",
            {"status": "PROCESSING", "tracking_number": "GC-TRACK-1"},
            format="json",
        )
        self.assertEqual(update.status_code, 200, update.data)
        self.assertEqual(update.data["tracking_number"], "GC-TRACK-1")

    def test_seller_cannot_fulfill_unpaid_mpesa_order(self):
        self.add_to_cart()
        order = self.checkout(payment_method="MPESA").data
        fulfillment = Fulfillment.objects.get(order_id=order["id"])
        self.client.force_authenticate(self.owner)

        response = self.client.patch(
            f"/api/store/orders/{fulfillment.id}/",
            {"status": "PROCESSING"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("M-Pesa payment must be confirmed", str(response.data["payment_status"]))
        self.assertEqual(Order.objects.get(pk=order["id"]).status, Order.Status.PENDING)

    def test_seller_cannot_reopen_cancelled_order_through_fulfillment(self):
        self.add_to_cart()
        order = self.checkout().data
        self.assertEqual(self.client.post(f"/api/orders/{order['id']}/cancel/").status_code, 200)
        fulfillment = Fulfillment.objects.get(order_id=order["id"])
        self.client.force_authenticate(self.owner)

        response = self.client.patch(
            f"/api/store/orders/{fulfillment.id}/",
            {"status": "PROCESSING"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.get(pk=order["id"]).status, Order.Status.CANCELLED)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock_quantity, 5)

    def test_review_requires_a_delivered_purchase_and_is_hidden_until_approved(self):
        self.add_to_cart()
        order_data = self.checkout().data
        order = Order.objects.get(pk=order_data["id"])
        response = self.client.post(
            f"/api/products/{self.product.id}/reviews/",
            {"order_id": str(order.id), "rating": 5, "comment": "Works very well."},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        order.status = Order.Status.DELIVERED
        order.save(update_fields=("status",))
        response = self.client.post(
            f"/api/products/{self.product.id}/reviews/",
            {"order_id": str(order.id), "rating": 5, "comment": "Works very well."},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.client.get(f"/api/products/{self.product.id}/reviews/").data["count"], 0)
