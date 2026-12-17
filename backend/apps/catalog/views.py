from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema

from .models import Category, Product, ProductImage, Store
from .permissions import IsAdminOrStoreOwner
from .filters import ProductFilter
from .serializers import (
    CategorySerializer,
    ProductImageSerializer,
    ProductSerializer,
    StoreSerializer,
    StoreSummarySerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and user.role == "seller":
            return Category.objects.filter(Q(store__isnull=True) | Q(store__owner=user))
        return super().get_queryset()

    def get_permissions(self):
        if self.action in {"update", "partial_update", "destroy"}:
            return [permissions.IsAdminUser()]
        if self.action == "create":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def perform_create(self, serializer):
        user = self.request.user
        if user.is_staff:
            serializer.save()
            return
        store = Store.objects.filter(
            owner=user,
            status=Store.Status.APPROVED,
            is_active=True,
        ).first()
        if user.role != "seller" or store is None:
            raise PermissionDenied(
                "Only merchants with an approved, active store can create categories."
            )
        serializer.save(store=store)


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = (IsAdminOrStoreOwner,)
    parser_classes = (JSONParser, MultiPartParser, FormParser)
    filterset_class = ProductFilter
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    search_fields = ("name", "description", "sku", "category__name", "store__name")
    ordering_fields = ("price", "created_at", "name")
    ordering = ("-created_at",)

    def get_queryset(self):
        queryset = Product.objects.select_related("category", "store", "store__owner").prefetch_related(
            "product_images", "reviews"
        )
        user = self.request.user
        if user.is_authenticated and user.is_staff and self.action in {
            "list", "retrieve", "update", "partial_update", "destroy", "mine"
        }:
            pass
        elif user.is_authenticated and self.action == "mine":
            queryset = queryset.filter(store__owner=user)
        elif user.is_authenticated and (
            user.role == "seller" or Store.objects.filter(owner=user).exists()
        ):
            queryset = queryset.filter(
                Q(is_active=True, store__status=Store.Status.APPROVED, store__is_active=True)
                | Q(store__owner=user)
            )
        else:
            queryset = queryset.filter(
                is_active=True, store__status=Store.Status.APPROVED, store__is_active=True
            )
        return queryset

    @action(detail=False, methods=("get",), permission_classes=(permissions.IsAuthenticated,))
    def mine(self, request, *args, **kwargs):
        return self.list(request, *args, **kwargs)

    def perform_create(self, serializer):
        user = self.request.user
        store_id = self.request.data.get("store_id")
        if user.is_staff and store_id:
            store = get_object_or_404(Store, pk=store_id)
        else:
            store = get_object_or_404(Store, owner=user, status=Store.Status.APPROVED, is_active=True)
        serializer.save(store=store)

    def perform_update(self, serializer):
        product = self.get_object()
        if not self.request.user.is_staff and product.store.owner_id != self.request.user.id:
            raise PermissionDenied("You may only manage products in your own store.")
        serializer.save(store=product.store)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active", "updated_at"))

    @action(detail=False, methods=("get",), permission_classes=(permissions.AllowAny,))
    def featured(self, request):
        queryset = self.filter_queryset(self.get_queryset().filter(is_featured=True))
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)


class StoreViewSet(viewsets.ModelViewSet):
    serializer_class = StoreSerializer
    parser_classes = (JSONParser, MultiPartParser, FormParser)

    def get_queryset(self):
        queryset = Store.objects.select_related("owner")
        if self.action == "mine":
            return queryset.filter(owner=self.request.user)
        if self.request.user.is_authenticated and self.request.user.is_staff:
            return queryset
        if self.request.user.is_authenticated:
            return queryset.filter(
                Q(status=Store.Status.APPROVED, is_active=True)
                | Q(owner=self.request.user)
            )
        return queryset.filter(status=Store.Status.APPROVED, is_active=True)

    def get_permissions(self):
        if self.action in {"list", "retrieve", "by_username"}:
            return [permissions.AllowAny()]
        if self.action == "mine":
            return [permissions.IsAuthenticated()]
        if self.action == "create":
            return [permissions.IsAuthenticated()]
        if self.action == "destroy":
            return [permissions.IsAdminUser()]
        return [IsAdminOrStoreOwner()]

    def get_serializer_class(self):
        if self.action in {"list", "retrieve", "by_username"} and not (
            self.request.user.is_authenticated and self.request.user.is_staff
        ):
            return StoreSummarySerializer
        return StoreSerializer

    @action(
        detail=False,
        methods=("get",),
        url_path=r"by-username/(?P<username>[^/.]+)",
        permission_classes=(permissions.AllowAny,),
    )
    def by_username(self, request, username=None):
        store = get_object_or_404(self.get_queryset(), username=username)
        return Response(self.get_serializer(store).data)

    @action(detail=False, methods=("get",), permission_classes=(permissions.IsAuthenticated,))
    def mine(self, request):
        store = get_object_or_404(self.get_queryset())
        return Response(self.get_serializer(store).data)

    def create(self, request, *args, **kwargs):
        if Store.objects.filter(owner=request.user).exists():
            return Response(
                {"detail": "You already have a store application."},
                status=status.HTTP_409_CONFLICT,
            )
        data = request.data.copy()
        if not data.get("username"):
            data["username"] = slugify(data.get("name", ""))
        serializer = StoreSerializer(data=data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        store = serializer.save(owner=request.user, status=Store.Status.PENDING, is_active=False)
        return Response(StoreSerializer(store, context=self.get_serializer_context()).data,
                        status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        store = self.get_object()
        if store.status == Store.Status.APPROVED and serializer.validated_data.get("status") == Store.Status.REJECTED:
            store.products.update(is_active=False)
        updated = serializer.save()
        if "status" in serializer.validated_data:
            updated.is_active = updated.status == Store.Status.APPROVED
            updated.save(update_fields=("is_active", "updated_at"))
            if updated.is_active and updated.owner.role == "customer":
                updated.owner.role = "seller"
                updated.owner.save(update_fields=("role",))


class ProductImageCollectionView(viewsets.ViewSet):
    permission_classes = (IsAdminOrStoreOwner,)
    parser_classes = (MultiPartParser, FormParser)

    @extend_schema(request=ProductImageSerializer, responses={status.HTTP_201_CREATED: ProductImageSerializer})
    def create(self, request, product_id):
        product = get_object_or_404(Product.objects.select_related("store"), pk=product_id)
        if not request.user.is_staff and product.store.owner_id != request.user.id:
            raise PermissionDenied("You may only manage images for your own products.")
        data = request.data.copy()
        if not data.get("display_order"):
            data["display_order"] = product.product_images.count()
        serializer = ProductImageSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        image = serializer.save(product=product)
        return Response(
            ProductImageSerializer(image, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(request=None, responses={status.HTTP_204_NO_CONTENT: None})
    def destroy(self, request, product_id, image_id):
        product = get_object_or_404(Product.objects.select_related("store"), pk=product_id)
        if not request.user.is_staff and product.store.owner_id != request.user.id:
            raise PermissionDenied("You may only manage images for your own products.")
        image = get_object_or_404(ProductImage, pk=image_id, product=product)
        image.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
