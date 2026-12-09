from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id", "order", "provider", "amount", "status", "payment_reference",
            "transaction_id", "phone_number", "created_at", "updated_at",
        )
        read_only_fields = fields


class PaymentInitiationSerializer(serializers.Serializer):
    order_id = serializers.UUIDField()
    phone_number = serializers.CharField(max_length=32)


class MpesaWebhookResponseSerializer(serializers.Serializer):
    ResultCode = serializers.IntegerField()
    ResultDesc = serializers.CharField()
