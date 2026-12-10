from django.contrib import admin

from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("payment_reference", "order", "provider", "amount", "status", "created_at")
    list_filter = ("provider", "status")
    search_fields = ("payment_reference", "transaction_id", "order__order_number", "user__email")
    readonly_fields = (
        "provider_response", "transaction_id", "merchant_request_id",
        "checkout_request_id", "verified_at", "callback_received_at",
        "transaction_at", "failure_reason",
    )
