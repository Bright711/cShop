from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.catalog.models import Category, Product, Store
from apps.commerce.models import Address, Order, OrderItem, Fulfillment
from apps.payments.models import Payment
from apps.payments.services import (
    PaymentProviderError,
    initiate_mpesa,
    normalize_phone,
    process_mpesa_callback,
)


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
                        {"Name": "TransactionDate", "Value": 20261210071000},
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
        self.payment.refresh_from_db()
        self.assertIsNotNone(self.payment.transaction_at)
        self.assertEqual(self.payment.transaction_id, "QAB123")

    @patch("apps.payments.services._query_stk")
    def test_callback_records_cancelled_payment_after_provider_confirmation(self, query):
        query.return_value = {
            "ResponseCode": "0", "ResultCode": "1032", "CheckoutRequestID": "ws_CO_TEST_001",
            "ResultDesc": "Request cancelled by user",
        }
        callback = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": "ws_CO_TEST_001",
                    "ResultCode": 1032,
                    "ResultDesc": "Request cancelled by user",
                }
            }
        }
        payment = process_mpesa_callback(callback)
        self.assertEqual(payment.status, Payment.Status.CANCELLED)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.FAILED)

    @patch("apps.payments.services._query_stk")
    def test_callback_does_not_mark_order_paid_when_amount_does_not_match(self, query):
        query.return_value = {
            "ResponseCode": "0", "ResultCode": "0", "CheckoutRequestID": "ws_CO_TEST_001",
        }
        callback = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": "ws_CO_TEST_001",
                    "ResultCode": 0,
                    "CallbackMetadata": {"Item": [
                        {"Name": "Amount", "Value": 1},
                        {"Name": "MpesaReceiptNumber", "Value": "TAMPERED"},
                    ]},
                }
            }
        }
        payment = process_mpesa_callback(callback)
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PENDING)

    def test_phone_normalization_accepts_supported_kenyan_formats(self):
        self.assertEqual(normalize_phone("0712345678"), "254712345678")
        self.assertEqual(normalize_phone("0112345678"), "254112345678")
        self.assertEqual(normalize_phone("+254712345678"), "254712345678")

    def test_invalid_phone_is_rejected(self):
        with self.assertRaises(PaymentProviderError):
            normalize_phone("071234567")

    def test_payment_endpoint_rejects_invalid_phone_before_creating_attempt(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            "/api/payments/initiate/",
            {"order_id": str(self.order.id), "phone_number": "071234"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Payment.objects.filter(order=self.order).count(), 1)

    @patch("apps.payments.views.initiate_mpesa")
    def test_initiation_ignores_client_amount_and_uses_order_total(self, initiate):
        self.client.force_authenticate(self.user)
        self.payment.status = Payment.Status.FAILED
        self.payment.checkout_request_id = ""
        self.payment.save(update_fields=("status", "checkout_request_id"))

        def accepted(payment, phone_number):
            self.assertEqual(payment.amount, self.order.total_amount)
            payment.checkout_request_id = "server-priced-checkout"
            payment.status = Payment.Status.PENDING
            payment.save(update_fields=("checkout_request_id", "status"))
            return payment

        initiate.side_effect = accepted
        response = self.client.post("/api/payments/initiate/", {
            "order_id": str(self.order.id),
            "phone_number": "0712345678",
            "amount": "1.00",
        }, format="json")
        self.assertIn(response.status_code, (200, 202))
        initiate.assert_called_once()

    @override_settings(
        CURRENCY="KES",
        MPESA_SHORTCODE="174379",
        MPESA_PASSKEY="test-passkey",
        MPESA_CALLBACK_URL="https://example.test/api/payments/webhooks/mpesa/",
        DEBUG=False,
    )
    @patch("apps.payments.services._post_json")
    def test_stk_push_uses_normalized_phone_and_server_order_amount(self, post_json):
        post_json.return_value = {
            "ResponseCode": "0",
            "MerchantRequestID": "merchant-1",
            "CheckoutRequestID": "checkout-1",
        }
        self.payment.amount = Decimal("100.00")
        self.payment.status = Payment.Status.INITIATING
        self.payment.save(update_fields=("amount", "status"))

        result = initiate_mpesa(self.payment, "0712345678")

        self.assertEqual(post_json.call_args.args[0], "/mpesa/stkpush/v1/processrequest")
        self.assertEqual(post_json.call_args.args[1]["Amount"], 100)
        self.assertEqual(post_json.call_args.args[1]["PhoneNumber"], "254712345678")
        self.assertEqual(post_json.call_args.args[1]["AccountReference"], self.payment.id.hex[:12].upper())
        self.assertLessEqual(len(post_json.call_args.args[1]["AccountReference"]), 12)
        self.assertLessEqual(len(post_json.call_args.args[1]["TransactionDesc"]), 13)
        self.assertEqual(result.status, Payment.Status.PENDING)

    @override_settings(
        CURRENCY="KES",
        MPESA_SHORTCODE="174379",
        MPESA_PASSKEY="test-passkey",
        MPESA_CALLBACK_URL="https://sandbox.safaricom.co.ke/api/payments/webhooks/mpesa/",
    )
    @patch("apps.payments.services._post_json")
    def test_stk_push_rejects_safaricom_api_host_as_callback_url(self, post_json):
        with self.assertRaisesRegex(PaymentProviderError, "public backend callback endpoint"):
            initiate_mpesa(self.payment, "0712345678")
        post_json.assert_not_called()


    def test_users_cannot_read_another_customers_payment(self):
        other = User.objects.create_user("other@example.com", "Secure-test-password-2026!")
        self.client.force_authenticate(other)
        response = self.client.get(f"/api/payments/{self.payment.id}/")
        self.assertEqual(response.status_code, 403)

    @patch("apps.payments.services._query_stk")
    def test_reconcile_requires_payment_owner(self, query):
        other = User.objects.create_user("other@example.com", "Secure-test-password-2026!")
        self.client.force_authenticate(other)
        response = self.client.post(f"/api/payments/{self.payment.id}/reconcile/")
        self.assertEqual(response.status_code, 403)
        query.assert_not_called()

    @patch("apps.payments.views.initiate_mpesa")
    def test_ambiguous_stk_result_is_not_retried_automatically(self, initiate):
        self.client.force_authenticate(self.user)
        self.payment.status = Payment.Status.FAILED
        self.payment.checkout_request_id = ""
        self.payment.save(update_fields=("status", "checkout_request_id"))
        initiate.side_effect = PaymentProviderError("Provider timed out.", uncertain=True)
        payload = {"order_id": str(self.order.id), "phone_number": "0712345678"}

        first = self.client.post("/api/payments/initiate/", payload, format="json")
        second = self.client.post("/api/payments/initiate/", payload, format="json")

        self.assertEqual(first.status_code, 202)
        self.assertEqual(first.data["status"], Payment.Status.INITIATING)
        self.assertEqual(second.status_code, 202)
        self.assertEqual(initiate.call_count, 1)
        self.assertEqual(Payment.objects.filter(order=self.order).count(), 2)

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
        self.assertEqual(repeated.status_code, 202)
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
