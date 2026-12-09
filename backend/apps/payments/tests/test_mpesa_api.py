from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product, Store
from apps.commerce.models import Address, Order, OrderItem, Fulfillment
from apps.payments.models import Payment
from apps.payments.services import PaymentProviderError, process_mpesa_callback


User = get_user_model()


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class MpesaCallbackTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("buyer@example.com", "Secure-test-password-2026!")
        self.owner = User.objects.create_user("seller@example.com", "Secure-test-password-2026!", role="seller")
        category = Category.objects.create(name="Audio", slug="audio")
        store = Store.objects.create(
            owner=self.owner, name="Audio Shop", username="audio-shop", email="shop@example.com",
            status=Store.Status.APPROVED, is_active=True,
        )
        product = Product.objects.create(
            store=store, category=category, name="Headphones", slug="headphones",
            sku="AUDIO-001", description="Wireless.", mrp=Decimal("100.00"),
            price=Decimal("100.00"), stock_quantity=3,
        )
        address = Address.objects.create(
            user=self.user, name="Buyer", email=self.user.email, street="Main",
            city="Nairobi", state="Nairobi", zip="00100", country="Kenya", phone="254700000000",
        )
        self.order = Order.objects.create(
            user=self.user, order_number="GC-TEST001", subtotal=Decimal("100.00"),
            shipping_cost=Decimal("0.00"), discount=Decimal("0.00"), total_amount=Decimal("100.00"),
            payment_method=Order.PaymentMethod.MPESA,
            shipping_address={"id": str(address.id), "street": address.street},
        )
        OrderItem.objects.create(
            order=self.order, product=product, store=store, product_name=product.name,
            sku=product.sku, unit_price=Decimal("100.00"), quantity=1, subtotal=Decimal("100.00"),
        )
        Fulfillment.objects.create(order=self.order, store=store)
        self.payment = Payment.objects.create(
            order=self.order, user=self.user, provider=Payment.Provider.MPESA,
            amount=Decimal("100.00"), payment_reference="payment-test-ref",
            checkout_request_id="ws_CO_TEST_001",
        )
        self.callback = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": "ws_CO_TEST_001",
                    "ResultCode": 0,
                    "CallbackMetadata": {"Item": [
                        {"Name": "Amount", "Value": 100},
                        {"Name": "MpesaReceiptNumber", "Value": "QAB123"},
                    ]},
                }
            }
        }

    @patch("apps.payments.services._query_stk")
    def test_server_verified_callback_marks_order_paid_and_is_idempotent(self, query):
        query.return_value = {
            "ResponseCode": "0", "ResultCode": "0", "CheckoutRequestID": "ws_CO_TEST_001",
        }
        first = process_mpesa_callback(self.callback)
        second = process_mpesa_callback(self.callback)

        self.assertEqual(first.status, Payment.Status.SUCCEEDED)
        self.assertEqual(second.status, Payment.Status.SUCCEEDED)
        self.assertEqual(query.call_count, 1)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(self.order.status, Order.Status.CONFIRMED)

    @patch("apps.payments.services._query_stk")
    def test_callback_does_not_mark_payment_paid_without_provider_confirmation(self, query):
        query.return_value = {
            "ResponseCode": "0", "ResultCode": "1032", "CheckoutRequestID": "ws_CO_TEST_001",
        }
        payment = process_mpesa_callback(self.callback)
        self.assertEqual(payment.status, Payment.Status.FAILED)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.FAILED)

    def test_users_cannot_read_another_customers_payment(self):
        other = User.objects.create_user("other@example.com", "Secure-test-password-2026!")
        self.client.force_authenticate(other)
        response = self.client.get(f"/api/payments/{self.payment.id}/")
        self.assertEqual(response.status_code, 403)

    def test_only_staff_can_confirm_cash_on_delivery_payment(self):
        self.order.payment_method = Order.PaymentMethod.COD
        self.order.save(update_fields=("payment_method",))
        self.payment.provider = Payment.Provider.COD
        self.payment.save(update_fields=("provider",))

        self.client.force_authenticate(self.user)
        denied = self.client.post(f"/api/payments/{self.payment.id}/confirm-cash/")
        self.assertEqual(denied.status_code, 403)

        staff = User.objects.create_user(
            "staff@example.com", "Secure-test-password-2026!", is_staff=True
        )
        self.client.force_authenticate(staff)
        confirmed = self.client.post(f"/api/payments/{self.payment.id}/confirm-cash/")
        self.assertEqual(confirmed.status_code, 200, confirmed.data)
        self.assertEqual(confirmed.data["status"], Payment.Status.SUCCEEDED)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)

    def test_webhook_acknowledges_unknown_callback_without_marking_any_payment_paid(self):
        response = self.client.post("/api/payments/webhooks/mpesa/", {
            "Body": {"stkCallback": {"CheckoutRequestID": "unknown", "ResultCode": 0}},
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.PENDING)

    @patch("apps.payments.views.initiate_mpesa")
    def test_failed_stk_attempt_can_be_retried_without_duplicate_active_attempts(self, initiate):
        self.client.force_authenticate(self.user)
        self.payment.status = Payment.Status.FAILED
        self.payment.checkout_request_id = ""
        self.payment.save(update_fields=("status", "checkout_request_id"))

        def initiate_attempt(payment, phone_number):
            if initiate.call_count == 1:
                raise PaymentProviderError("Provider unavailable.")
            payment.checkout_request_id = "ws_CO_RETRY_001"
            payment.status = Payment.Status.PENDING
            payment.save(update_fields=("checkout_request_id", "status"))
            return payment

        initiate.side_effect = initiate_attempt
        payload = {"order_id": str(self.order.id), "phone_number": "254712345678"}

        failed = self.client.post("/api/payments/initiate/", payload, format="json")
        self.assertEqual(failed.status_code, 502)
        retried = self.client.post("/api/payments/initiate/", payload, format="json")
        self.assertEqual(retried.status_code, 202, retried.data)
        self.assertEqual(retried.data["status"], Payment.Status.PENDING)
        self.assertEqual(Payment.objects.filter(order=self.order, provider=Payment.Provider.MPESA).count(), 3)

        repeated = self.client.post("/api/payments/initiate/", payload, format="json")
        self.assertEqual(repeated.status_code, 200)
        self.assertEqual(Payment.objects.filter(order=self.order, provider=Payment.Provider.MPESA).count(), 3)
        self.assertEqual(initiate.call_count, 2)

    @patch("apps.payments.services._query_stk")
    @patch("apps.payments.views.initiate_mpesa")
    def test_immediate_verified_callback_is_not_overwritten_by_initiation_response(self, initiate, query):
        self.client.force_authenticate(self.user)
        self.payment.status = Payment.Status.FAILED
        self.payment.checkout_request_id = ""
        self.payment.save(update_fields=("status", "checkout_request_id"))
        query.return_value = {
            "ResponseCode": "0", "ResultCode": "0", "CheckoutRequestID": "ws_CO_FAST_001",
        }

        def accepted_and_paid(payment, phone_number):
            payment.checkout_request_id = "ws_CO_FAST_001"
            payment.status = Payment.Status.PENDING
            payment.save(update_fields=("checkout_request_id", "status"))
            process_mpesa_callback({
                "Body": {
                    "stkCallback": {
                        "CheckoutRequestID": "ws_CO_FAST_001",
                        "ResultCode": 0,
                        "CallbackMetadata": {"Item": [
                            {"Name": "Amount", "Value": 100},
                            {"Name": "MpesaReceiptNumber", "Value": "FAST123"},
                        ]},
                    }
                }
            })
            return payment

        initiate.side_effect = accepted_and_paid
        response = self.client.post("/api/payments/initiate/", {
            "order_id": str(self.order.id),
            "phone_number": "254712345678",
        }, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], Payment.Status.SUCCEEDED)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)
