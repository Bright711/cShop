import base64
import re
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.commerce.models import Order
from .models import Payment


class PaymentProviderError(Exception):
    pass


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
    try:
        response = requests.post(
            f"{_base_url()}{path}",
            json=payload,
            headers={"Authorization": f"Bearer {_access_token()}"},
            timeout=15,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise PaymentProviderError("The M-Pesa request could not be completed.") from exc
    if not isinstance(data, dict):
        raise PaymentProviderError("M-Pesa returned an unexpected response.")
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
        "AccountReference": payment.payment_reference,
        "TransactionDesc": f"GoCart order {payment.order.order_number}",
    }
    data = _post_json("/mpesa/stkpush/v1/processrequest", payload)
    if str(data.get("ResponseCode")) != "0":
        raise PaymentProviderError(data.get("ResponseDescription") or "M-Pesa rejected the payment request.")
    checkout_request_id = data.get("CheckoutRequestID")
    if not checkout_request_id:
        raise PaymentProviderError("M-Pesa did not return a checkout request reference.")

    payment.merchant_request_id = data.get("MerchantRequestID", "")
    payment.checkout_request_id = checkout_request_id
    payment.phone_number = phone
    payment.provider_response = data
    payment.status = Payment.Status.PENDING
    payment.save(update_fields=(
        "merchant_request_id", "checkout_request_id", "phone_number",
        "provider_response", "status", "updated_at",
    ))
    return payment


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
    callback = payload.get("Body", {}).get("stkCallback", {})
    checkout_request_id = callback.get("CheckoutRequestID")
    if not checkout_request_id:
        raise PaymentProviderError("Callback is missing a checkout request reference.")
    payment = Payment.objects.filter(checkout_request_id=checkout_request_id).first()
    if payment is None:
        return None

    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status == Payment.Status.SUCCEEDED:
            return payment
        payment.provider_response = payload
        payment.callback_received_at = timezone.now()
        payment.save(update_fields=("provider_response", "callback_received_at", "updated_at"))

    query = _query_stk(checkout_request_id)
    if str(query.get("CheckoutRequestID")) != checkout_request_id:
        return payment
    if str(query.get("ResponseCode")) != "0":
        return payment
    if str(query.get("ResultCode")) != "0":
        payment.status = Payment.Status.FAILED
        payment.save(update_fields=("status", "updated_at"))
        order = payment.order
        if order.payment_status != Order.PaymentStatus.PAID:
            order.payment_status = Order.PaymentStatus.FAILED
            order.save(update_fields=("payment_status", "updated_at"))
        return payment

    metadata_items = callback.get("CallbackMetadata", {}).get("Item", [])
    metadata = {item.get("Name"): item.get("Value") for item in metadata_items if isinstance(item, dict)}
    try:
        callback_amount = Decimal(str(metadata["Amount"]))
        receipt = str(metadata["MpesaReceiptNumber"])
    except (KeyError, ValueError, TypeError):
        return payment
    if callback_amount != payment.amount or not receipt:
        return payment

    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status == Payment.Status.SUCCEEDED:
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
        payment.save(update_fields=("status", "transaction_id", "verified_at", "updated_at"))
        order.payment_status = Order.PaymentStatus.PAID
        if order.status == Order.Status.PENDING:
            order.status = Order.Status.CONFIRMED
        order.save(update_fields=("payment_status", "status", "updated_at"))
    return payment
