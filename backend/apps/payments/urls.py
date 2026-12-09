from django.urls import path

from .views import (
    CashPaymentConfirmView,
    MpesaWebhookView,
    PaymentDetailView,
    PaymentInitiateView,
    PaymentReconcileView,
)

urlpatterns = [
    path("payments/initiate/", PaymentInitiateView.as_view(), name="payment-initiate"),
    path("payments/webhooks/mpesa/", MpesaWebhookView.as_view(), name="mpesa-webhook"),
    path("payments/<uuid:payment_id>/", PaymentDetailView.as_view(), name="payment-detail"),
    path("payments/<uuid:payment_id>/reconcile/", PaymentReconcileView.as_view(), name="payment-reconcile"),
    path("payments/<uuid:payment_id>/confirm-cash/", CashPaymentConfirmView.as_view(), name="payment-confirm-cash"),
]
