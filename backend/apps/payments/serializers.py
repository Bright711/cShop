from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id", "order", "provider", "amount", "status", "payment_reference",
            "transaction_id", "phone_number", "failure_reason", "callback_received_at",
            "verified_at", "transaction_at", "created_at", "updated_at",
        )
        read_only_fields = fields


class PaymentInitiationSerializer(serializers.Serializer):
    order_id = serializers.UUIDField()
    phone_number = serializers.CharField(max_length=32)

    def validate_phone_number(self, value):
        from .services import PaymentProviderError, normalize_phone

        try:
            return normalize_phone(value)
        except PaymentProviderError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class MpesaWebhookResponseSerializer(serializers.Serializer):
    ResultCode = serializers.IntegerField()
    ResultDesc = serializers.CharField()
