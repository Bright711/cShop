import secrets
from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.db import transaction
from django.db.models import F, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.contrib.auth import get_user_model
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.catalog.models import Product, Store
from apps.accounts.serializers import UserSerializer
from apps.payments.models import Payment
from .models import Address, Cart, CartItem, ContactMessage, Coupon, Fulfillment, Order, OrderItem, Review, Wishlist, WishlistItem
from .serializers import (
    AddressSerializer,
    AdminDashboardSerializer,
    AdminReviewSerializer,
    CartItemUpdateRequestSerializer,
    CartItemSerializer,
    CartSerializer,
    CheckoutSerializer,
    ContactMessageSerializer,
    ContactMessageStatusSerializer,
    CouponPreviewSerializer,
    CouponSerializer,
    CouponValidationRequestSerializer,
    CouponValidationSerializer,
    FulfillmentUpdateRequestSerializer,
    OrderStatusUpdateRequestSerializer,
    OrderSerializer,
    OrderItemSerializer,
    ReviewSerializer,
    ReviewModerationRequestSerializer,
    ReviewModerationResponseSerializer,
    SellerDashboardSerializer,
    SellerFulfillmentSerializer,
    WishlistItemSerializer,
    WishlistItemCreateRequestSerializer,
)


class ContactMessageCreateView(generics.CreateAPIView):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = (permissions.AllowAny,)


class AdminContactMessageViewSet(
    viewsets.GenericViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageStatusSerializer
    permission_classes = (permissions.IsAdminUser,)
    http_method_names = ("get", "patch", "head", "options")
    ordering_fields = ("created_at", "status")
    ordering = ("-created_at",)


def get_cart(user, *, lock=False):
    cart, _ = Cart.objects.get_or_create(user=user)
    if lock:
        return Cart.objects.select_for_update().get(pk=cart.pk)
    return cart


def cart_subtotal(cart):
    return sum(
        (item.product.price * item.quantity for item in cart.items.select_related("product")),
        Decimal("0.00"),
    ).quantize(Decimal("0.01"))


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = (permissions.IsAuthenticated,)
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Address.objects.none()
        return Address.objects.filter(user=self.request.user)


class CartView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=CartSerializer)
    def get(self, request):
        return Response(CartSerializer(get_cart(request.user), context={"request": request}).data)

    @extend_schema(request=None, responses={status.HTTP_204_NO_CONTENT: None})
    def delete(self, request):
        cart = get_cart(request.user)
        cart.items.all().delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CartItemCollectionView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=CartItemSerializer, responses={status.HTTP_200_OK: CartSerializer, status.HTTP_201_CREATED: CartSerializer})
    def post(self, request):
        serializer = CartItemSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        product = serializer.validated_data["product"]
        quantity = serializer.validated_data["quantity"]

        with transaction.atomic():
            cart = get_cart(request.user, lock=True)
            product = Product.objects.select_for_update().select_related("store").get(pk=product.pk)
            if not product.is_active or not product.store.is_active or product.store.status != Store.Status.APPROVED:
                raise ValidationError({"product_id": "This product is not available."})
            item, created = CartItem.objects.select_for_update().get_or_create(
                cart=cart,
                product=product,
                defaults={"quantity": quantity},
            )
            total_quantity = quantity if created else item.quantity + quantity
            if total_quantity > product.stock_quantity:
                raise ValidationError({"quantity": "Requested quantity exceeds available stock."})
            if not created:
                item.quantity = total_quantity
                item.save(update_fields=("quantity", "updated_at"))
        cart.refresh_from_db()
        return Response(
            CartSerializer(cart, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class CartItemDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=CartItemUpdateRequestSerializer, responses=CartSerializer)
    def patch(self, request, item_id):
        item = get_object_or_404(
            CartItem.objects.select_related("product", "cart"),
            pk=item_id,
            cart__user=request.user,
        )
        serializer = CartItemSerializer(
            item, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            product = Product.objects.select_for_update().select_related("store").get(pk=item.product_id)
            quantity = serializer.validated_data.get("quantity", item.quantity)
            if not product.is_active or not product.store.is_active or product.store.status != Store.Status.APPROVED:
                raise ValidationError({"product": "This product is not available."})
            if quantity > product.stock_quantity:
                raise ValidationError({"quantity": "Requested quantity exceeds available stock."})
            item.quantity = quantity
            item.save(update_fields=("quantity", "updated_at"))
        item.cart.refresh_from_db()
        return Response(CartSerializer(item.cart, context={"request": request}).data)

    @extend_schema(request=None, responses={status.HTTP_204_NO_CONTENT: None})
    def delete(self, request, item_id):
        item = get_object_or_404(CartItem, pk=item_id, cart__user=request.user)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CouponValidationView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=CouponValidationRequestSerializer, responses=CouponPreviewSerializer)
    def post(self, request):
        serializer = CouponValidationSerializer(data={"code": request.data.get("code", "")})
        serializer.is_valid(raise_exception=True)
        coupon = serializer.validated_data["coupon"]
        subtotal = cart_subtotal(get_cart(request.user))
        if subtotal < coupon.minimum_order_amount:
            raise ValidationError({"code": f"Minimum order amount is {coupon.minimum_order_amount}."})
        if coupon.discount_type == Coupon.DiscountType.PERCENT:
            if coupon.discount_value > 100:
                raise ValidationError({"code": "Coupon configuration is invalid."})
            discount = subtotal * coupon.discount_value / Decimal("100")
        else:
            discount = coupon.discount_value
        return Response({
            "code": coupon.code,
            "description": coupon.description,
            "discount_type": coupon.discount_type,
            "discount_value": coupon.discount_value,
            "discount_amount": min(subtotal, discount).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            ),
            "minimum_order_amount": coupon.minimum_order_amount,
        })


class CheckoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=CheckoutSerializer, responses={status.HTTP_200_OK: OrderSerializer, status.HTTP_201_CREATED: OrderSerializer})
    def post(self, request):
        idempotency_key = request.headers.get("Idempotency-Key", "").strip()
        if not idempotency_key or len(idempotency_key) > 128:
            raise ValidationError({"Idempotency-Key": "A unique key of up to 128 characters is required."})
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            locked_user = type(request.user).objects.select_for_update().get(pk=request.user.pk)
            existing_order = Order.objects.filter(
                user=locked_user, idempotency_key=idempotency_key
            ).first()
            if existing_order:
                return Response(
                    OrderSerializer(existing_order, context={"request": request}).data,
                    status=status.HTTP_200_OK,
                )

            address = get_object_or_404(
                Address.objects.select_for_update(), pk=data["address_id"], user=locked_user
            )
            cart = get_cart(locked_user, lock=True)
            cart_items = list(
                cart.items.select_for_update()
                .select_related("product", "product__store", "product__category")
                .order_by("product_id")
            )
            if not cart_items:
                raise ValidationError({"cart": "Your cart is empty."})

            item_products = []
            subtotal = Decimal("0.00")
            for cart_item in cart_items:
                product = Product.objects.select_for_update().select_related("store").get(pk=cart_item.product_id)
                if (
                    not product.is_active
                    or not product.store.is_active
                    or product.store.status != Store.Status.APPROVED
                ):
                    raise ValidationError({"cart": f"{product.name} is no longer available."})
                if cart_item.quantity > product.stock_quantity:
                    raise ValidationError({
                        "cart": f"Only {product.stock_quantity} of {product.name} remain in stock."
                    })
                item_products.append((cart_item, product))
                subtotal += product.price * cart_item.quantity

            coupon = None
            discount = Decimal("0.00")
            coupon_code = data.get("coupon_code", "").strip().upper()
            if coupon_code:
                coupon = Coupon.objects.select_for_update().filter(code=coupon_code).first()
                now = timezone.now()
                if (
                    coupon is None
                    or not coupon.is_active
                    or coupon.valid_from > now
                    or coupon.valid_until <= now
                    or (coupon.usage_limit is not None and coupon.usage_count >= coupon.usage_limit)
                ):
                    raise ValidationError({"coupon_code": "Coupon is invalid, expired, or exhausted."})
                if subtotal < coupon.minimum_order_amount:
                    raise ValidationError({
                        "coupon_code": f"Minimum order amount is {coupon.minimum_order_amount}."
                    })
                if coupon.discount_type == Coupon.DiscountType.PERCENT:
                    if coupon.discount_value > 100:
                        raise ValidationError({"coupon_code": "Coupon configuration is invalid."})
                    discount = subtotal * coupon.discount_value / Decimal("100")
                else:
                    discount = coupon.discount_value
                discount = min(subtotal, discount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

            shipping_cost = Decimal(settings.SHIPPING_FLAT_RATE)
            if shipping_cost < 0:
                raise ValidationError({"detail": "Shipping configuration is invalid."})
            total = (subtotal + shipping_cost - discount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            order_number = f"GC-{secrets.token_hex(5).upper()}"
            address_snapshot = {
                "id": str(address.id),
                "name": address.name,
                "email": address.email,
                "street": address.street,
                "city": address.city,
                "state": address.state,
                "zip": address.zip,
                "country": address.country,
                "phone": address.phone,
            }
            order = Order.objects.create(
                user=locked_user,
                order_number=order_number,
                idempotency_key=idempotency_key,
                subtotal=subtotal.quantize(Decimal("0.01")),
                shipping_cost=shipping_cost,
                discount=discount,
                total_amount=total,
                payment_method=data["payment_method"],
                shipping_address=address_snapshot,
                coupon=coupon,
                currency=settings.CURRENCY,
                delivery_note=data.get("delivery_note", ""),
            )
            for cart_item, product in item_products:
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    store=product.store,
                    product_name=product.name,
                    sku=product.sku,
                    unit_price=product.price,
                    quantity=cart_item.quantity,
                    subtotal=product.price * cart_item.quantity,
                )
                product.stock_quantity -= cart_item.quantity
                product.save(update_fields=("stock_quantity", "updated_at"))
            store_ids = {product.store_id for _, product in item_products}
            Fulfillment.objects.bulk_create([
                Fulfillment(order=order, store_id=store_id)
                for store_id in store_ids
            ])
            if coupon:
                Coupon.objects.filter(pk=coupon.pk).update(usage_count=F("usage_count") + 1)
            Payment.objects.create(
                order=order,
                user=locked_user,
                provider=data["payment_method"],
                amount=total,
                payment_reference=secrets.token_urlsafe(24),
            )
            cart.items.all().delete()

        order = Order.objects.prefetch_related("items", "items__product").get(pk=order.pk)
        return Response(
            OrderSerializer(order, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class OrderViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = OrderSerializer

    def get_permissions(self):
        if self.action in {"update", "partial_update"}:
            return [permissions.IsAdminUser()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        queryset = Order.objects.prefetch_related("items", "items__product").select_related("coupon")
        if self.request.user.is_staff:
            return queryset
        return queryset.filter(user=self.request.user)

    def partial_update(self, request, *args, **kwargs):
        order = self.get_object()
        next_status = request.data.get("status")
        allowed = {
            Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
            Order.Status.CONFIRMED: {Order.Status.PROCESSING, Order.Status.CANCELLED},
            Order.Status.PROCESSING: {Order.Status.SHIPPED},
            Order.Status.SHIPPED: {Order.Status.DELIVERED},
            Order.Status.DELIVERED: set(),
            Order.Status.CANCELLED: set(),
        }
        if next_status not in Order.Status.values:
            raise ValidationError({"status": "Invalid order status."})
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            if next_status not in allowed[order.status]:
                raise ValidationError({"status": f"Cannot move an order from {order.status} to {next_status}."})
            if next_status == Order.Status.CANCELLED:
                if order.payment_status == Order.PaymentStatus.PAID:
                    raise ValidationError({"status": "Paid orders need a verified refund before cancellation."})
                if order.payments.filter(
                    provider=Payment.Provider.MPESA,
                    status__in=(Payment.Status.PENDING, Payment.Status.INITIATING),
                ).exists():
                    raise ValidationError({"status": "An M-Pesa payment is still in progress."})
                for item in order.items.select_related("product"):
                    if item.product_id:
                        Product.objects.filter(pk=item.product_id).update(
                            stock_quantity=F("stock_quantity") + item.quantity
                        )
            order.status = next_status
            order.save(update_fields=("status", "updated_at"))
        return Response(self.get_serializer(order).data)

    def update(self, request, *args, **kwargs):
        return Response(
            {"detail": "Use PATCH to update the order status."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def destroy(self, request, *args, **kwargs):
        raise PermissionDenied("Orders cannot be deleted.")

class OrderCancelView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=OrderSerializer)
    def post(self, request, order_id):
        order = get_object_or_404(Order.objects.prefetch_related("items"), pk=order_id)
        if not request.user.is_staff and order.user_id != request.user.id:
            raise PermissionDenied("You may only cancel your own orders.")
        if order.status not in {Order.Status.PENDING, Order.Status.CONFIRMED}:
            raise ValidationError({"status": "This order can no longer be cancelled."})
        if order.payment_status == Order.PaymentStatus.PAID:
            raise ValidationError({"payment_status": "Paid orders require a refund before cancellation."})
        if order.payments.filter(
            provider=Payment.Provider.MPESA,
            status__in=(Payment.Status.PENDING, Payment.Status.INITIATING),
        ).exists():
            raise ValidationError({"payment_status": "An M-Pesa payment is still in progress."})
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            if order.status not in {Order.Status.PENDING, Order.Status.CONFIRMED}:
                raise ValidationError({"status": "This order can no longer be cancelled."})
            if order.payment_status == Order.PaymentStatus.PAID:
                raise ValidationError({"payment_status": "Paid orders require a refund before cancellation."})
            if order.payments.filter(
                provider=Payment.Provider.MPESA,
                status__in=(Payment.Status.PENDING, Payment.Status.INITIATING),
            ).exists():
                raise ValidationError({"payment_status": "An M-Pesa payment is still in progress."})
            for item in order.items.select_related("product"):
                if item.product_id:
                    Product.objects.filter(pk=item.product_id).update(
                        stock_quantity=F("stock_quantity") + item.quantity
                    )
            order.status = Order.Status.CANCELLED
            order.save(update_fields=("status", "updated_at"))
        return Response(OrderSerializer(order, context={"request": request}).data)


class ProductReviewsView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Review.objects.none()
        queryset = Review.objects.filter(
            product_id=self.kwargs["product_id"], is_approved=True
        ).select_related("user")
        if self.request.user.is_staff:
            return Review.objects.filter(product_id=self.kwargs["product_id"]).select_related("user")
        return queryset

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if getattr(self, "swagger_fake_view", False):
            return context
        context["product"] = get_object_or_404(Product, pk=self.kwargs["product_id"], is_active=True)
        return context


class WishlistView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=WishlistItemSerializer(many=True))
    def get(self, request):
        wishlist, _ = Wishlist.objects.get_or_create(user=request.user)
        items = wishlist.items.select_related("product", "product__category", "product__store").prefetch_related("product__product_images")
        return Response(WishlistItemSerializer(items, many=True, context={"request": request}).data)


class WishlistItemCollectionView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=WishlistItemCreateRequestSerializer, responses=WishlistItemSerializer)
    def post(self, request):
        serializer = WishlistItemSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        wishlist, _ = Wishlist.objects.get_or_create(user=request.user)
        item, created = WishlistItem.objects.get_or_create(
            wishlist=wishlist, product=serializer.validated_data["product"]
        )
        return Response(
            WishlistItemSerializer(item, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class WishlistItemDetailView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses={status.HTTP_204_NO_CONTENT: None})
    def delete(self, request, item_id):
        item = get_object_or_404(WishlistItem, pk=item_id, wishlist__user=request.user)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminDashboardView(APIView):
    permission_classes = (permissions.IsAdminUser,)

    @extend_schema(request=None, responses=AdminDashboardSerializer)
    def get(self, request):
        orders = Order.objects.all()
        daily_orders = orders.order_by("created_at").values("created_at", "total_amount")
        return Response({
            "orders": orders.count(),
            "stores": Store.objects.count(),
            "products": Product.objects.count(),
            "revenue": orders.filter(payment_status=Order.PaymentStatus.PAID).aggregate(
                total=Sum("total_amount")
            )["total"] or Decimal("0.00"),
            "allOrders": [{
                "createdAt": row["created_at"],
                "total": row["total_amount"],
            } for row in daily_orders[:500]],
        })


class SellerDashboardView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=SellerDashboardSerializer)
    def get(self, request):
        store = get_object_or_404(Store, owner=request.user, status=Store.Status.APPROVED, is_active=True)
        items = OrderItem.objects.filter(store=store)
        cash_on_delivery_due = items.filter(
            order__payment_method=Order.PaymentMethod.COD,
            order__payment_status=Order.PaymentStatus.PENDING,
        ).exclude(order__status=Order.Status.CANCELLED).aggregate(
            total=Sum("subtotal")
        )["total"] or Decimal("0.00")
        return Response({
            "storeId": str(store.id),
            "storeUsername": store.username,
            "totalProducts": store.products.count(),
            "totalOrders": items.values("order_id").distinct().count(),
            "totalEarnings": items.filter(order__payment_status=Order.PaymentStatus.PAID).aggregate(
                total=Sum("subtotal")
            )["total"] or Decimal("0.00"),
            "cashOnDeliveryDue": cash_on_delivery_due,
            "ratings": [{
                "id": str(review.id),
                "rating": review.rating,
                "review": review.comment,
                "productId": str(review.product_id),
                "user": {"name": review.user.name, "image": ""},
                "createdAt": review.created_at.isoformat(),
                "updatedAt": review.updated_at.isoformat(),
                "product": {
                    "id": str(review.product_id),
                    "name": review.product.name,
                    "category": review.product.category.name,
                },
            } for review in Review.objects.filter(
                product__store=store, is_approved=True
            ).select_related("user", "product", "product__category")[:100]],
        })


class SellerOrdersView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses=SellerFulfillmentSerializer(many=True))
    def get(self, request):
        store = get_object_or_404(Store, owner=request.user, status=Store.Status.APPROVED, is_active=True)
        fulfillments = Fulfillment.objects.filter(store=store).select_related(
            "order", "store"
        ).prefetch_related("order__items", "order__items__product")
        return Response([self.serialize_fulfillment(item, request) for item in fulfillments])

    @extend_schema(request=FulfillmentUpdateRequestSerializer, responses=SellerFulfillmentSerializer)
    def patch(self, request, fulfillment_id):
        store = get_object_or_404(Store, owner=request.user, status=Store.Status.APPROVED, is_active=True)
        with transaction.atomic():
            fulfillment = get_object_or_404(
                Fulfillment.objects.select_for_update().select_related("order"),
                pk=fulfillment_id,
                store=store,
            )
            order = fulfillment.order
            if order.status in {Order.Status.CANCELLED, Order.Status.DELIVERED}:
                raise ValidationError({"status": "This order can no longer be fulfilled."})
            if (
                order.payment_method == Order.PaymentMethod.MPESA
                and order.payment_status != Order.PaymentStatus.PAID
            ):
                raise ValidationError({"payment_status": "M-Pesa payment must be confirmed before fulfillment."})
            next_status = request.data.get("status")
            allowed = {
                Fulfillment.Status.CONFIRMED: {Fulfillment.Status.PROCESSING},
                Fulfillment.Status.PROCESSING: {Fulfillment.Status.SHIPPED},
                Fulfillment.Status.SHIPPED: {Fulfillment.Status.DELIVERED},
                Fulfillment.Status.DELIVERED: set(),
            }
            if next_status not in Fulfillment.Status.values:
                raise ValidationError({"status": "Invalid fulfillment status."})
            if next_status not in allowed[fulfillment.status]:
                raise ValidationError({"status": f"Cannot move fulfillment from {fulfillment.status} to {next_status}."})
            fulfillment.status = next_status
            fulfillment.tracking_number = str(request.data.get("tracking_number", fulfillment.tracking_number))[:100]
            fulfillment.save(update_fields=("status", "tracking_number", "updated_at"))
            states = list(order.fulfillments.values_list("status", flat=True))
            if states and all(state == Fulfillment.Status.DELIVERED for state in states):
                order.status = Order.Status.DELIVERED
            elif any(state == Fulfillment.Status.SHIPPED for state in states):
                order.status = Order.Status.SHIPPED
            elif any(state == Fulfillment.Status.PROCESSING for state in states):
                order.status = Order.Status.PROCESSING
            else:
                order.status = Order.Status.CONFIRMED
            order.save(update_fields=("status", "updated_at"))
        return Response(self.serialize_fulfillment(fulfillment, request))

    def serialize_fulfillment(self, fulfillment, request):
        order = fulfillment.order
        return {
            "fulfillment_id": str(fulfillment.id),
            "fulfillment_status": fulfillment.status,
            "tracking_number": fulfillment.tracking_number,
            "order": OrderSerializer(order, context={"request": request}).data,
            "orderItems": OrderItemSerializer(
                order.items.filter(store=fulfillment.store).select_related("product"),
                many=True,
                context={"request": request},
            ).data,
        }


class CouponViewSet(viewsets.ModelViewSet):
    queryset = Coupon.objects.all().order_by("-created_at")
    serializer_class = CouponSerializer
    permission_classes = (permissions.IsAdminUser,)
    lookup_field = "code"
    lookup_value_regex = "[A-Za-z0-9_-]+"


class AdminOrderViewSet(OrderViewSet):
    def get_permissions(self):
        return [permissions.IsAdminUser()]

    @extend_schema(request=OrderStatusUpdateRequestSerializer, responses=OrderSerializer)
    def partial_update(self, request, *args, **kwargs):
        return super().partial_update(request, *args, **kwargs)


class AdminCustomerViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAdminUser,)
    search_fields = ("email", "first_name", "last_name")
    filterset_fields = ("role", "is_active")
    ordering_fields = ("date_joined", "email")
    ordering = ("-date_joined",)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return get_user_model().objects.none()
        return get_user_model().objects.all().order_by("-date_joined")


class AdminReviewViewSet(viewsets.GenericViewSet, mixins.ListModelMixin, mixins.UpdateModelMixin):
    permission_classes = (permissions.IsAdminUser,)
    serializer_class = ReviewSerializer
    queryset = Review.objects.select_related("user", "product", "order").all()

    @extend_schema(responses=AdminReviewSerializer(many=True))
    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        rows = page if page is not None else self.get_queryset()
        data = [{
            "id": str(review.id),
            "user": review.user.email,
            "product": review.product.name,
            "rating": review.rating,
            "comment": review.comment,
            "is_approved": review.is_approved,
            "created_at": review.created_at,
        } for review in rows]
        return self.get_paginated_response(data) if page is not None else Response(data)

    @extend_schema(request=ReviewModerationRequestSerializer, responses=ReviewModerationResponseSerializer)
    def partial_update(self, request, *args, **kwargs):
        review = self.get_object()
        if not isinstance(request.data.get("is_approved"), bool):
            raise ValidationError({"is_approved": "A boolean moderation decision is required."})
        review.is_approved = request.data["is_approved"]
        review.save(update_fields=("is_approved", "updated_at"))
        return Response({"id": str(review.id), "is_approved": review.is_approved})

    def update(self, request, *args, **kwargs):
        return Response({"detail": "Use PATCH to moderate a review."}, status=status.HTTP_405_METHOD_NOT_ALLOWED)
