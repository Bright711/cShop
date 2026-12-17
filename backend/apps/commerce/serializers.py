from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field

from apps.catalog.models import Product
from apps.catalog.serializers import ProductSerializer
from .models import Address, Cart, CartItem, ContactMessage, Coupon, Fulfillment, Order, OrderItem, Review, WishlistItem


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = (
            "id", "full_name", "email", "phone_number", "subject",
            "message", "status", "created_at",
        )
        read_only_fields = ("id", "status", "created_at")


class ContactMessageStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ("id", "full_name", "email", "phone_number", "subject", "message", "status", "created_at")
        read_only_fields = (
            "id", "full_name", "email", "phone_number", "subject", "message", "created_at",
        )


class AddressSerializer(serializers.ModelSerializer):
    userId = serializers.IntegerField(source="user_id", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Address
        fields = (
            "id", "userId", "name", "email", "street", "city", "state",
            "zip", "country", "phone", "is_default", "createdAt",
        )
        read_only_fields = ("id", "userId", "createdAt")

    def create(self, validated_data):
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            Address.objects.filter(user=instance.user, is_default=True).exclude(pk=instance.pk).update(is_default=False)
        return super().update(instance, validated_data)


class CartItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        source="product", queryset=Product.objects.filter(is_active=True), write_only=True
    )
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = ("id", "product", "product_id", "quantity", "line_total", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def validate(self, attrs):
        product = attrs.get("product", getattr(self.instance, "product", None))
        quantity = attrs.get("quantity", getattr(self.instance, "quantity", None))
        if product and (
            not product.is_active
            or not product.store.is_active
            or product.store.status != "approved"
        ):
            raise serializers.ValidationError({"product_id": "This product is not available."})
        if product and quantity and quantity > product.stock_quantity:
            raise serializers.ValidationError({"quantity": "Requested quantity exceeds available stock."})
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["line_total"] = f"{instance.product.price * instance.quantity:.2f}"
        return data


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()
    shipping_estimate = serializers.SerializerMethodField()
    total_estimate = serializers.SerializerMethodField()
    total_quantity = serializers.SerializerMethodField()
    currency = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = (
            "id", "items", "subtotal", "shipping_estimate", "total_estimate",
            "total_quantity", "currency", "updated_at",
        )

    @extend_schema_field(serializers.DecimalField(max_digits=12, decimal_places=2))
    def get_subtotal(self, obj) -> str:
        return f"{sum((item.product.price * item.quantity for item in obj.items.select_related('product')), start=0):.2f}"

    @extend_schema_field(serializers.IntegerField())
    def get_total_quantity(self, obj) -> int:
        return sum(item.quantity for item in obj.items.all())

    @extend_schema_field(serializers.DecimalField(max_digits=10, decimal_places=2))
    def get_shipping_estimate(self, obj) -> str:
        return f"{Decimal(settings.SHIPPING_FLAT_RATE):.2f}"

    @extend_schema_field(serializers.DecimalField(max_digits=12, decimal_places=2))
    def get_total_estimate(self, obj) -> str:
        total = Decimal(self.get_subtotal(obj)) + Decimal(self.get_shipping_estimate(obj))
        return f"{total:.2f}"

    @extend_schema_field(serializers.CharField())
    def get_currency(self, obj) -> str:
        return settings.CURRENCY


class OrderItemSerializer(serializers.ModelSerializer):
    productId = serializers.UUIDField(source="product_id", read_only=True)
    price = serializers.DecimalField(source="unit_price", max_digits=10, decimal_places=2, read_only=True)
    product = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ("id", "order_id", "productId", "product_name", "sku", "price", "quantity", "subtotal", "product")

    @extend_schema_field(OpenApiTypes.OBJECT)
    def get_product(self, obj) -> dict[str, object]:
        if obj.product:
            return ProductSerializer(obj.product, context=self.context).data
        return {"id": None, "name": obj.product_name, "images": []}


class OrderSerializer(serializers.ModelSerializer):
    total = serializers.DecimalField(source="total_amount", max_digits=12, decimal_places=2, read_only=True)
    userId = serializers.IntegerField(source="user_id", read_only=True)
    addressId = serializers.SerializerMethodField()
    isPaid = serializers.SerializerMethodField()
    paymentMethod = serializers.CharField(source="payment_method", read_only=True)
    isCouponUsed = serializers.SerializerMethodField()
    orderItems = OrderItemSerializer(source="items", many=True, read_only=True)
    address = serializers.JSONField(source="shipping_address", read_only=True)
    storeId = serializers.SerializerMethodField()
    order_number = serializers.CharField(read_only=True)

    class Meta:
        model = Order
        fields = (
            "id", "order_number", "total", "subtotal", "shipping_cost", "discount",
            "status", "payment_status", "userId", "storeId", "addressId",
            "isPaid", "paymentMethod", "isCouponUsed", "created_at", "updated_at",
            "orderItems", "address", "currency",
        )

    @extend_schema_field(serializers.UUIDField(allow_null=True))
    def get_addressId(self, obj) -> str | None:
        return obj.shipping_address.get("id")

    @extend_schema_field(serializers.BooleanField())
    def get_isPaid(self, obj) -> bool:
        return obj.payment_status == Order.PaymentStatus.PAID

    @extend_schema_field(serializers.BooleanField())
    def get_isCouponUsed(self, obj) -> bool:
        return obj.coupon_id is not None

    @extend_schema_field(serializers.UUIDField(allow_null=True))
    def get_storeId(self, obj) -> str | None:
        first_item = obj.items.select_related("store").first()
        return str(first_item.store_id) if first_item else None


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.UUIDField()
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices)
    coupon_code = serializers.CharField(max_length=40, required=False, allow_blank=True)
    delivery_note = serializers.CharField(max_length=500, required=False, allow_blank=True)


class CartItemUpdateRequestSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)


class CouponValidationSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=40)

    def validate(self, attrs):
        code = attrs["code"].strip().upper()
        coupon = Coupon.objects.filter(code=code, is_active=True).first()
        now = timezone.now()
        if (
            coupon is None
            or coupon.valid_from > now
            or coupon.valid_until <= now
            or (coupon.usage_limit is not None and coupon.usage_count >= coupon.usage_limit)
        ):
            raise serializers.ValidationError({"code": "Coupon is invalid, expired, or exhausted."})
        attrs["coupon"] = coupon
        return attrs


class CouponPreviewSerializer(serializers.Serializer):
    code = serializers.CharField()
    description = serializers.CharField()
    discount_type = serializers.ChoiceField(choices=Coupon.DiscountType.choices)
    discount_value = serializers.DecimalField(max_digits=8, decimal_places=2)
    discount_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    minimum_order_amount = serializers.DecimalField(max_digits=10, decimal_places=2)


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = (
            "id", "code", "description", "discount_type", "discount_value",
            "minimum_order_amount", "valid_from", "valid_until", "usage_limit",
            "usage_count", "is_active", "created_at",
        )
        read_only_fields = ("id", "usage_count", "created_at")

    def validate(self, attrs):
        if "code" in attrs:
            attrs["code"] = attrs["code"].strip().upper()
        discount_type = attrs.get("discount_type", getattr(self.instance, "discount_type", None))
        value = attrs.get("discount_value", getattr(self.instance, "discount_value", None))
        if discount_type == Coupon.DiscountType.PERCENT and value is not None and value > 100:
            raise serializers.ValidationError({"discount_value": "Percent discount cannot exceed 100."})
        valid_from = attrs.get("valid_from", getattr(self.instance, "valid_from", None))
        valid_until = attrs.get("valid_until", getattr(self.instance, "valid_until", None))
        if valid_from and valid_until and valid_until <= valid_from:
            raise serializers.ValidationError({"valid_until": "Expiry must be after the start date."})
        return attrs


class ReviewSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    productId = serializers.UUIDField(source="product_id", read_only=True)
    order_id = serializers.PrimaryKeyRelatedField(
        source="order", queryset=Order.objects.all(), write_only=True
    )

    class Meta:
        model = Review
        fields = ("id", "rating", "comment", "productId", "order_id", "user", "created_at", "updated_at")
        read_only_fields = ("id", "productId", "user", "created_at", "updated_at")

    @extend_schema_field(serializers.DictField(child=serializers.CharField()))
    def get_user(self, obj) -> dict[str, str]:
        return {"name": obj.user.name, "image": ""}

    def validate(self, attrs):
        request = self.context["request"]
        order = attrs.get("order")
        product = self.context.get("product")
        if order.user_id != request.user.id:
            raise serializers.ValidationError({"order_id": "Order does not belong to this account."})
        if order.status != Order.Status.DELIVERED:
            raise serializers.ValidationError({"order_id": "Only delivered orders can be reviewed."})
        if not order.items.filter(product=product).exists():
            raise serializers.ValidationError({"order_id": "This order does not contain this product."})
        return attrs

    def create(self, validated_data):
        return Review.objects.create(
            user=self.context["request"].user,
            product=self.context["product"],
            **validated_data,
        )


class WishlistItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        source="product", queryset=Product.objects.filter(is_active=True), write_only=True
    )

    class Meta:
        model = WishlistItem
        fields = ("id", "product", "product_id", "created_at")
        read_only_fields = ("id", "created_at")

    def validate(self, attrs):
        product = attrs["product"]
        if not product.store.is_active or product.store.status != "approved":
            raise serializers.ValidationError({"product_id": "This product is not available."})
        return attrs


class OrderStatusUpdateRequestSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)


class SellerDashboardReviewSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    rating = serializers.IntegerField()
    review = serializers.CharField()
    productId = serializers.UUIDField()
    user = serializers.DictField(child=serializers.CharField())
    createdAt = serializers.DateTimeField()
    updatedAt = serializers.DateTimeField()
    product = serializers.DictField(child=serializers.CharField())


class SellerDashboardSerializer(serializers.Serializer):
    storeId = serializers.UUIDField()
    storeUsername = serializers.CharField()
    totalProducts = serializers.IntegerField()
    totalOrders = serializers.IntegerField()
    totalEarnings = serializers.DecimalField(max_digits=12, decimal_places=2)
    cashOnDeliveryDue = serializers.DecimalField(max_digits=12, decimal_places=2)
    ratings = SellerDashboardReviewSerializer(many=True)


class FulfillmentUpdateRequestSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Fulfillment.Status.choices)
    tracking_number = serializers.CharField(max_length=100, required=False, allow_blank=True)


class SellerFulfillmentSerializer(serializers.Serializer):
    fulfillment_id = serializers.UUIDField()
    fulfillment_status = serializers.ChoiceField(choices=Fulfillment.Status.choices)
    tracking_number = serializers.CharField()
    order = OrderSerializer()
    orderItems = OrderItemSerializer(many=True)


class DashboardOrderSerializer(serializers.Serializer):
    createdAt = serializers.DateTimeField()
    total = serializers.DecimalField(max_digits=12, decimal_places=2)


class AdminDashboardSerializer(serializers.Serializer):
    orders = serializers.IntegerField()
    stores = serializers.IntegerField()
    products = serializers.IntegerField()
    revenue = serializers.DecimalField(max_digits=12, decimal_places=2)
    allOrders = DashboardOrderSerializer(many=True)


class CouponValidationRequestSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=40)


class WishlistItemCreateRequestSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()


class AdminReviewSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    user = serializers.EmailField()
    product = serializers.CharField()
    rating = serializers.IntegerField()
    comment = serializers.CharField()
    is_approved = serializers.BooleanField()
    created_at = serializers.DateTimeField()


class ReviewModerationRequestSerializer(serializers.Serializer):
    is_approved = serializers.BooleanField()


class ReviewModerationResponseSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    is_approved = serializers.BooleanField()
