from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AddressViewSet,
    AdminDashboardView,
    AdminCustomerViewSet,
    AdminContactMessageViewSet,
    AdminOrderViewSet,
    AdminReviewViewSet,
    CartItemCollectionView,
    CartItemDetailView,
    CartView,
    CheckoutView,
    ContactMessageCreateView,
    CouponViewSet,
    CouponValidationView,
    OrderCancelView,
    OrderViewSet,
    ProductReviewsView,
    SellerDashboardView,
    SellerOrdersView,
    WishlistItemCollectionView,
    WishlistItemDetailView,
    WishlistView,
)

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")
router.register("orders", OrderViewSet, basename="order")
router.register("admin/orders", AdminOrderViewSet, basename="admin-order")
router.register("admin/customers", AdminCustomerViewSet, basename="admin-customer")
router.register("admin/contact-messages", AdminContactMessageViewSet, basename="admin-contact-message")
router.register("admin/coupons", CouponViewSet, basename="admin-coupon")
router.register("admin/reviews", AdminReviewViewSet, basename="admin-review")

urlpatterns = [
    path("contact/", ContactMessageCreateView.as_view(), name="contact-message-create"),
    path("cart/", CartView.as_view(), name="cart"),
    path("cart/items/", CartItemCollectionView.as_view(), name="cart-items"),
    path("cart/items/<uuid:item_id>/", CartItemDetailView.as_view(), name="cart-item-detail"),
    path("orders/checkout/", CheckoutView.as_view(), name="order-checkout"),
    path("orders/<uuid:order_id>/cancel/", OrderCancelView.as_view(), name="order-cancel"),
    path("coupons/validate/", CouponValidationView.as_view(), name="coupon-validate"),
    path("products/<uuid:product_id>/reviews/", ProductReviewsView.as_view(), name="product-reviews"),
    path("wishlist/", WishlistView.as_view(), name="wishlist"),
    path("wishlist/items/", WishlistItemCollectionView.as_view(), name="wishlist-items"),
    path("wishlist/items/<uuid:item_id>/", WishlistItemDetailView.as_view(), name="wishlist-item-detail"),
    path("store/dashboard/", SellerDashboardView.as_view(), name="store-dashboard"),
    path("store/orders/", SellerOrdersView.as_view(http_method_names=["get"]), name="store-orders"),
    path(
        "store/orders/<uuid:fulfillment_id>/",
        SellerOrdersView.as_view(http_method_names=["patch"]),
        name="store-order-detail",
    ),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("", include(router.urls)),
]
