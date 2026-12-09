from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CategoryViewSet, ProductImageCollectionView, ProductViewSet, StoreViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("products", ProductViewSet, basename="product")
router.register("stores", StoreViewSet, basename="store")

urlpatterns = [
    path("", include(router.urls)),
    path(
        "products/<uuid:product_id>/images/",
        ProductImageCollectionView.as_view({"post": "create"}),
        name="product-image-create",
    ),
    path(
        "products/<uuid:product_id>/images/<int:image_id>/",
        ProductImageCollectionView.as_view({"delete": "destroy"}),
        name="product-image-delete",
    ),
]
