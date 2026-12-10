import secrets

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.models import Order
from .models import Payment
from .serializers import MpesaWebhookResponseSerializer, PaymentInitiationSerializer, PaymentSerializer
from .services import (
    PaymentProviderError,
    initiate_mpesa,
    process_mpesa_callback,
    reconcile_mpesa_payment,
)


class PaymentInitiateView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=PaymentInitiationSerializer, responses={status.HTTP_200_OK: PaymentSerializer, status.HTTP_202_ACCEPTED: PaymentSerializer})
    def post(self, request):
        serializer = PaymentInitiationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = get_object_or_404(Order, pk=serializer.validated_data["order_id"])
        if not request.user.is_staff and order.user_id != request.user.id:
            raise PermissionDenied("You may only pay for your own orders.")
        if order.status == Order.Status.CANCELLED:
            raise ValidationError({"status": "Cancelled orders cannot be paid."})
        if order.payment_method != Order.PaymentMethod.MPESA:
            raise ValidationError({"payment_method": "This order is not configured for M-Pesa."})
        if order.payment_status == Order.PaymentStatus.PAID:
            raise ValidationError({"payment_status": "This order is already paid."})

        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            if order.status == Order.Status.CANCELLED:
                raise ValidationError({"status": "Cancelled orders cannot be paid."})
            if order.payment_status == Order.PaymentStatus.PAID:
                raise ValidationError({"payment_status": "This order is already paid."})
            payment = Payment.objects.filter(
                order=order,
                provider=Payment.Provider.MPESA,
                status__in=(Payment.Status.PENDING, Payment.Status.INITIATING),
            ).order_by("-created_at").first()
            if payment and payment.checkout_request_id:
                return Response(
                    PaymentSerializer(payment).data,
                    status=status.HTTP_202_ACCEPTED,
                )
            if payment and payment.status == Payment.Status.INITIATING:
                return Response(
                    PaymentSerializer(payment).data,
                    status=status.HTTP_202_ACCEPTED,
                )
            if payment is None or payment.status == Payment.Status.FAILED:
                payment = Payment.objects.create(
                    order=order,
                    user=order.user,
                    provider=Payment.Provider.MPESA,
                    amount=order.total_amount,
                    payment_reference=secrets.token_urlsafe(24),
                    status=Payment.Status.INITIATING,
                    phone_number=serializer.validated_data["phone_number"],
                )
            else:
                payment.status = Payment.Status.INITIATING
                payment.phone_number = serializer.validated_data["phone_number"]
                payment.failure_reason = ""
                payment.save(update_fields=(
                    "status", "phone_number", "failure_reason", "updated_at",
                ))
            if order.payment_status != Order.PaymentStatus.PAID:
                order.payment_status = Order.PaymentStatus.PENDING
                order.save(update_fields=("payment_status", "updated_at"))

        try:
            payment = initiate_mpesa(payment, serializer.validated_data["phone_number"])
        except PaymentProviderError as exc:
            with transaction.atomic():
                payment = Payment.objects.select_for_update().get(pk=payment.pk)
                order = Order.objects.select_for_update().get(pk=order.pk)
                if payment.status != Payment.Status.SUCCEEDED:
                    payment.status = (
                        Payment.Status.INITIATING
                        if exc.uncertain
                        else Payment.Status.FAILED
                    )
                    payment.failure_reason = str(exc)[:1000]
                    payment.save(update_fields=("status", "failure_reason", "updated_at"))
                    if order.payment_status != Order.PaymentStatus.PAID and not exc.uncertain:
                        order.payment_status = Order.PaymentStatus.FAILED
                        order.save(update_fields=("payment_status", "updated_at"))
            if payment.status == Payment.Status.SUCCEEDED:
                return Response(PaymentSerializer(payment).data)
            if exc.uncertain:
                return Response(
                    PaymentSerializer(payment).data,
                    status=status.HTTP_202_ACCEPTED,
                )
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        payment.refresh_from_db()
        response_status = (
            status.HTTP_200_OK
            if payment.status == Payment.Status.SUCCEEDED
            else status.HTTP_202_ACCEPTED
        )
        return Response(PaymentSerializer(payment).data, status=response_status)


class PaymentDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=PaymentSerializer)
    def get(self, request, payment_id):
        payment = get_object_or_404(Payment, pk=payment_id)
        if not request.user.is_staff and payment.user_id != request.user.id:
            raise PermissionDenied("You may only view your own payments.")
        return Response(PaymentSerializer(payment).data)


class PaymentReconcileView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses={status.HTTP_200_OK: PaymentSerializer, status.HTTP_202_ACCEPTED: PaymentSerializer})
    def post(self, request, payment_id):
        payment = get_object_or_404(Payment, pk=payment_id)
        if not request.user.is_staff and payment.user_id != request.user.id:
            raise PermissionDenied("You may only reconcile your own payments.")
        if payment.provider != Payment.Provider.MPESA:
            raise ValidationError({"provider": "Only M-Pesa payments can be reconciled."})
        if payment.status == Payment.Status.SUCCEEDED:
            return Response(PaymentSerializer(payment).data)
        try:
            updated = reconcile_mpesa_payment(payment)
        except PaymentProviderError:
            return Response(
                {"detail": "Payment verification is temporarily unavailable; status remains pending."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(PaymentSerializer(updated or payment).data)


class CashPaymentConfirmView(APIView):
    permission_classes = (permissions.IsAdminUser,)

    @extend_schema(request=None, responses=PaymentSerializer)
    def post(self, request, payment_id):
        with transaction.atomic():
            payment = get_object_or_404(
                Payment.objects.select_for_update().select_related("order"),
                pk=payment_id,
            )
            order = Order.objects.select_for_update().get(pk=payment.order_id)
            if payment.provider != Payment.Provider.COD or order.payment_method != Order.PaymentMethod.COD:
                raise ValidationError({"provider": "Only cash-on-delivery payments can be confirmed here."})
            if order.status == Order.Status.CANCELLED:
                raise ValidationError({"status": "Cancelled orders cannot be marked paid."})
            if payment.amount != order.total_amount:
                raise ValidationError({"amount": "Payment amount does not match the order total."})
            if payment.status != Payment.Status.SUCCEEDED:
                payment.status = Payment.Status.SUCCEEDED
                payment.transaction_id = f"COD-{order.order_number}"
                payment.verified_at = timezone.now()
                payment.save(update_fields=("status", "transaction_id", "verified_at", "updated_at"))
                order.payment_status = Order.PaymentStatus.PAID
                if order.status == Order.Status.PENDING:
                    order.status = Order.Status.CONFIRMED
                order.save(update_fields=("payment_status", "status", "updated_at"))
        return Response(PaymentSerializer(payment).data)


class MpesaWebhookView(APIView):
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    @extend_schema(request=OpenApiTypes.OBJECT, responses=MpesaWebhookResponseSerializer)
    def post(self, request):
        if not isinstance(request.data, dict):
            raise ValidationError({"detail": "Invalid callback payload."})
        try:
            process_mpesa_callback(request.data)
        except PaymentProviderError:
            return Response({"ResultCode": 0, "ResultDesc": "Accepted for reconciliation."})
        return Response({"ResultCode": 0, "ResultDesc": "Accepted."})
