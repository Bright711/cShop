import base64
import re
from datetime import datetime
from decimal import Decimal
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.commerce.models import Order
from .models import Payment


class PaymentProviderError(Exception):
    def __init__(self, message, *, uncertain=False):
        super().__init__(message)
        self.uncertain = uncertain


def _base_url():
    if settings.MPESA_ENVIRONMENT == "production":
        return "https://api.safaricom.co.ke"
    return "https://sandbox.safaricom.co.ke"


def _access_token():
    if not settings.MPESA_CONSUMER_KEY or not settings.MPESA_CONSUMER_SECRET:
        raise PaymentProviderError("M-Pesa credentials are not configured.")
    try:
        response = requests.get(
            f"{_base_url()}/oauth/v1/generate?grant_type=client_credentials",
            auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
            timeout=10,
        )
        response.raise_for_status()
        token = response.json().get("access_token")
    except (requests.RequestException, ValueError) as exc:
        raise PaymentProviderError("Could not authenticate with the M-Pesa API.") from exc
    if not token:
        raise PaymentProviderError("M-Pesa did not return an access token.")
    return token


def _timestamp():
    return datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")


def _password(timestamp):
    value = f"{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}"
    return base64.b64encode(value.encode("utf-8")).decode("ascii")


def normalize_phone(value):
    digits = re.sub(r"\D", "", value)
    if digits.startswith("0") and len(digits) == 10:
        digits = "254" + digits[1:]
    elif digits.startswith("7") and len(digits) == 9:
        digits = "254" + digits
    if not re.fullmatch(r"254[17]\d{8}", digits):
        raise PaymentProviderError("Enter a valid Kenyan mobile phone number.")
    return digits


def _post_json(path, payload):
    token = _access_token()
    try:
        response = requests.post(
            f"{_base_url()}{path}",
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        uncertain = path.endswith("/mpesa/stkpush/v1/processrequest")
        message = "The M-Pesa request could not be completed."
        if isinstance(exc, requests.HTTPError) and exc.response is not None:
            uncertain = uncertain and exc.response.status_code >= 500
            try:
                details = exc.response.json()
            except ValueError:
                details = {}
            if isinstance(details, dict):
                provider_message = next(
                    (
                        details[key]
                        for key in ("errorMessage", "ResponseDescription", "error_description")
                        if isinstance(details.get(key), str) and details[key].strip()
                    ),
                    None,
                )
                if provider_message:
                    message = f"M-Pesa rejected the request: {provider_message[:300]}"
                else:
                    message = f"M-Pesa returned HTTP {exc.response.status_code}."
        raise PaymentProviderError(
            message,
            uncertain=uncertain,
        ) from exc
    if not isinstance(data, dict):
        raise PaymentProviderError(
            "M-Pesa returned an unexpected response.",
            uncertain=path.endswith("/mpesa/stkpush/v1/processrequest"),
        )
    return data


def initiate_mpesa(payment, phone_number):
    if settings.CURRENCY != "KES":
        raise PaymentProviderError("M-Pesa checkout is only enabled when CURRENCY=KES.")
    if not all((
        settings.MPESA_SHORTCODE,
        settings.MPESA_PASSKEY,
        settings.MPESA_CALLBACK_URL,
    )):
        raise PaymentProviderError("M-Pesa shortcode, passkey, and callback URL must be configured.")
    if not settings.DEBUG and not settings.MPESA_CALLBACK_URL.startswith("https://"):
        raise PaymentProviderError("Production M-Pesa callbacks must use HTTPS.")
    callback_host = urlparse(settings.MPESA_CALLBACK_URL).hostname
    provider_host = urlparse(_base_url()).hostname
    if callback_host and callback_host.lower() == provider_host:
        raise PaymentProviderError(
            "MPESA_CALLBACK_URL must point to your public backend callback endpoint, not the Safaricom API host."
        )
    if payment.amount != payment.amount.to_integral_value() or payment.amount < 1:
        raise PaymentProviderError("M-Pesa requires a whole-number amount of at least KES 1.")

    phone = normalize_phone(phone_number)
    timestamp = _timestamp()
    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": _password(timestamp),
        "Timestamp": timestamp,
        "TransactionType": "CustomerPayBillOnline",
        "Amount": int(payment.amount),
        "PartyA": phone,
        "PartyB": settings.MPESA_SHORTCODE,
        "PhoneNumber": phone,
        "CallBackURL": settings.MPESA_CALLBACK_URL,
        "AccountReference": payment.id.hex[:12].upper(),
        "TransactionDesc": "C-Shop Order",
    }
    data = _post_json("/mpesa/stkpush/v1/processrequest", payload)
    if str(data.get("ResponseCode")) != "0":
        raise PaymentProviderError(data.get("ResponseDescription") or "M-Pesa rejected the payment request.")
    checkout_request_id = data.get("CheckoutRequestID")
    if not checkout_request_id:
        raise PaymentProviderError(
            "M-Pesa did not return a checkout request reference.",
            uncertain=True,
        )

    payment.merchant_request_id = data.get("MerchantRequestID", "")
    payment.checkout_request_id = checkout_request_id
    payment.phone_number = phone
    payment.provider_response = data
    payment.status = Payment.Status.PENDING
    payment.save(update_fields=(
        "merchant_request_id", "checkout_request_id", "phone_number",
        "provider_response", "status", "failure_reason", "updated_at",
    ))
    return payment


def _terminal_status_for_result(result_code):
    if str(result_code) == "1032":
        return Payment.Status.CANCELLED
    if str(result_code) == "1037":
        return Payment.Status.EXPIRED
    return Payment.Status.FAILED


def _save_terminal_failure(payment, result_code, description):
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status in {
            Payment.Status.SUCCEEDED,
            Payment.Status.FAILED,
            Payment.Status.CANCELLED,
            Payment.Status.EXPIRED,
        }:
            return payment
        order = Order.objects.select_for_update().get(pk=payment.order_id)
        payment.status = _terminal_status_for_result(result_code)
        payment.failure_reason = str(description or "M-Pesa payment was not completed.")[:1000]
        payment.save(update_fields=("status", "failure_reason", "updated_at"))
        if order.payment_status != Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.FAILED
            order.save(update_fields=("payment_status", "updated_at"))
        return payment


def _transaction_datetime(value):
    try:
        parsed = datetime.strptime(str(value), "%Y%m%d%H%M%S")
    except (TypeError, ValueError):
        return None
    return timezone.make_aware(parsed, ZoneInfo("Africa/Nairobi"))


def _query_stk(checkout_request_id):
    if not settings.MPESA_SHORTCODE or not settings.MPESA_PASSKEY:
        raise PaymentProviderError("M-Pesa shortcode and passkey must be configured.")
    timestamp = _timestamp()
    return _post_json(
        "/mpesa/stkpushquery/v1/query",
        {
            "BusinessShortCode": settings.MPESA_SHORTCODE,
            "Password": _password(timestamp),
            "Timestamp": timestamp,
            "CheckoutRequestID": checkout_request_id,
        },
    )


def process_mpesa_callback(payload):
    if not isinstance(payload, dict):
        raise PaymentProviderError("Callback payload must be an object.")
    body = payload.get("Body")
    if not isinstance(body, dict):
        raise PaymentProviderError("Callback is missing its STK result.")
    callback = body.get("stkCallback", {})
    if not isinstance(callback, dict):
        raise PaymentProviderError("Callback is missing its STK result.")
    checkout_request_id = callback.get("CheckoutRequestID")
    if not checkout_request_id:
        raise PaymentProviderError("Callback is missing a checkout request reference.")
    payment = Payment.objects.filter(checkout_request_id=checkout_request_id).first()
    if payment is None:
        return None

    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status in {
            Payment.Status.SUCCEEDED,
            Payment.Status.FAILED,
            Payment.Status.CANCELLED,
            Payment.Status.EXPIRED,
        }:
            return payment
        payment.provider_response = payload
        payment.callback_received_at = timezone.now()
        payment.save(update_fields=("provider_response", "callback_received_at", "updated_at"))

    query = _query_stk(checkout_request_id)
    if str(query.get("CheckoutRequestID")) != checkout_request_id:
        return payment
    if str(query.get("ResponseCode")) != "0":
        return payment
    query_result_code = query.get("ResultCode")
    callback_result_code = callback.get("ResultCode")
    if str(query_result_code) != str(callback_result_code):
        return payment
    if str(query_result_code) != "0":
        return _save_terminal_failure(
            payment,
            query_result_code,
            query.get("ResultDesc") or callback.get("ResultDesc"),
        )

    callback_metadata = callback.get("CallbackMetadata")
    if not isinstance(callback_metadata, dict):
        return payment
    metadata_items = callback_metadata.get("Item", [])
    if not isinstance(metadata_items, list):
        return payment
    metadata = {item.get("Name"): item.get("Value") for item in metadata_items if isinstance(item, dict)}
    try:
        callback_amount = Decimal(str(metadata["Amount"]))
        receipt = str(metadata["MpesaReceiptNumber"])
    except (KeyError, ValueError, TypeError):
        return payment
    if callback_amount != payment.amount or not receipt:
        return payment
    callback_merchant_id = callback.get("MerchantRequestID")
    if (
        callback_merchant_id
        and payment.merchant_request_id
        and str(callback_merchant_id) != payment.merchant_request_id
    ):
        return payment
    callback_phone = metadata.get("PhoneNumber")
    if callback_phone and str(callback_phone) != payment.phone_number:
        return payment
    transaction_at = _transaction_datetime(metadata.get("TransactionDate"))

    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status in {
            Payment.Status.SUCCEEDED,
            Payment.Status.FAILED,
            Payment.Status.CANCELLED,
            Payment.Status.EXPIRED,
        }:
            return payment
        order = Order.objects.select_for_update().get(pk=payment.order_id)
        if payment.amount != order.total_amount:
            return payment
        existing = Payment.objects.filter(transaction_id=receipt).exclude(pk=payment.pk).exists()
        if existing:
            return payment
        payment.status = Payment.Status.SUCCEEDED
        payment.transaction_id = receipt
        payment.verified_at = timezone.now()
        payment.failure_reason = ""
        payment.transaction_at = transaction_at
        payment.save(update_fields=(
            "status", "transaction_id", "verified_at", "transaction_at",
            "failure_reason", "updated_at",
        ))
        order.payment_status = Order.PaymentStatus.PAID
        if order.status == Order.Status.PENDING:
            order.status = Order.Status.CONFIRMED
        order.save(update_fields=("payment_status", "status", "updated_at"))
    return payment


def reconcile_mpesa_payment(payment):
    if payment.status in {
        Payment.Status.SUCCEEDED,
        Payment.Status.FAILED,
        Payment.Status.CANCELLED,
        Payment.Status.EXPIRED,
    }:
        return payment
    if not payment.checkout_request_id:
        return payment
    query = _query_stk(payment.checkout_request_id)
    if str(query.get("CheckoutRequestID")) != payment.checkout_request_id:
        return payment
    if str(query.get("ResponseCode")) != "0":
        return payment
    result_code = query.get("ResultCode")
    if str(result_code) == "0":
        if payment.callback_received_at:
            return process_mpesa_callback(payment.provider_response)
        return payment
    return _save_terminal_failure(
        payment,
        result_code,
        query.get("ResultDesc"),
    )
