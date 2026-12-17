from django.conf import settings
import secrets
from django.utils.text import slugify
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from .models import Category, Product, ProductImage, Store


def validate_image_size(image):
    if image and image.size > settings.MAX_IMAGE_SIZE_BYTES:
        raise serializers.ValidationError(
            f"Image must be no larger than {settings.MAX_IMAGE_SIZE_BYTES // 1048576} MB."
        )
    return image


class CategorySerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Category
        fields = ("id", "name", "slug", "description", "image", "created_at")
        read_only_fields = ("id", "created_at")

    def validate_image(self, image):
        return validate_image_size(image)


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt_text", "display_order")
        read_only_fields = ("id",)

    def validate_image(self, image):
        return validate_image_size(image)


class ProductReviewSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    rating = serializers.IntegerField()
    review = serializers.CharField()
    productId = serializers.UUIDField()
    user = serializers.DictField(child=serializers.CharField())
    createdAt = serializers.DateTimeField()
    updatedAt = serializers.DateTimeField()


class StoreSummarySerializer(serializers.ModelSerializer):
    logo = serializers.SerializerMethodField()
    user = serializers.SerializerMethodField()

    class Meta:
        model = Store
        fields = ("id", "name", "username", "description", "address", "logo", "email", "contact", "user")

    @extend_schema_field(serializers.CharField(allow_blank=True))
    def get_logo(self, obj) -> str:
        if not obj.logo:
            return ""
        request = self.context.get("request")
        return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url

    @extend_schema_field(serializers.DictField(child=serializers.CharField()))
    def get_user(self, obj) -> dict[str, str]:
        return {
            "id": str(obj.owner_id),
            "name": obj.owner.name,
            "email": obj.owner.email,
            "image": "",
        }


class StoreSerializer(serializers.ModelSerializer):
    owner = serializers.PrimaryKeyRelatedField(read_only=True)
    logo = serializers.ImageField(required=False, allow_null=True)
    user = serializers.SerializerMethodField()

    class Meta:
        model = Store
        fields = (
            "id", "owner", "name", "username", "description", "address",
            "email", "contact", "logo", "status", "is_active", "created_at", "updated_at", "user",
        )
        read_only_fields = ("id", "owner", "created_at", "updated_at")

    @extend_schema_field(serializers.DictField(child=serializers.CharField()))
    def get_user(self, obj) -> dict[str, str]:
        return {
            "id": str(obj.owner_id),
            "name": obj.owner.name,
            "email": obj.owner.email,
            "image": "",
        }

    def validate_logo(self, image):
        return validate_image_size(image)

    def validate_username(self, value):
        username = slugify(value)
        if not username:
            raise serializers.ValidationError("Enter a valid store username.")
        return username

    def validate(self, attrs):
        request = self.context.get("request")
        if request and not request.user.is_staff and (
            "status" in request.data or "is_active" in request.data
        ):
            raise serializers.ValidationError(
                {"status": "Only administrators can change store approval or activation."}
            )
        return attrs


class ProductSerializer(serializers.ModelSerializer):
    storeId = serializers.UUIDField(source="store_id", read_only=True)
    category = serializers.CharField(source="category.name", read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        source="category", queryset=Category.objects.all(), write_only=True
    )
    inStock = serializers.BooleanField(source="in_stock", read_only=True)
    images = serializers.SerializerMethodField()
    store = StoreSummarySerializer(read_only=True)
    rating = serializers.SerializerMethodField()
    image_uploads = ProductImageSerializer(
        source="product_images", many=True, required=False, write_only=True
    )
    store_id = serializers.PrimaryKeyRelatedField(
        source="store", queryset=Store.objects.all(), write_only=True, required=False
    )
    sku = serializers.CharField(required=False, allow_blank=True, max_length=64)

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "description", "condition", "sku", "mrp", "price",
            "images", "image_uploads", "category", "category_id", "storeId",
            "store_id", "store", "stock_quantity", "inStock", "is_active",
            "is_featured", "rating", "created_at", "updated_at",
        )
        read_only_fields = ("id", "slug", "created_at", "updated_at", "rating", "storeId")

    @extend_schema_field(serializers.ListField(child=serializers.URLField()))
    def get_images(self, obj) -> list[str]:
        request = self.context.get("request")
        image_urls = []
        for item in obj.product_images.all():
            url = item.image.url
            image_urls.append(request.build_absolute_uri(url) if request else url)
        return image_urls

    @extend_schema_field(ProductReviewSummarySerializer(many=True))
    def get_rating(self, obj) -> list[dict[str, object]]:
        from apps.commerce.models import Review

        reviews = obj.reviews.filter(is_approved=True).select_related("user")
        request = self.context.get("request")
        return [{
            "id": str(review.id),
            "rating": review.rating,
            "review": review.comment,
            "productId": str(obj.id),
            "user": {"name": review.user.name, "image": ""},
            "createdAt": review.created_at.isoformat(),
            "updatedAt": review.updated_at.isoformat(),
        } for review in reviews[:20]]

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", None))
        mrp = attrs.get("mrp", getattr(self.instance, "mrp", None))
        if price is not None and mrp is not None and price > mrp:
            raise serializers.ValidationError({"price": "Sale price cannot exceed MRP."})
        request = self.context.get("request")
        category = attrs.get("category")
        if (
            request
            and request.user.is_authenticated
            and not request.user.is_staff
            and category is not None
            and category.store_id is not None
            and category.store.owner_id != request.user.id
        ):
            raise serializers.ValidationError(
                {"category_id": "You may only use categories available to your store."}
            )
        return attrs

    def create(self, validated_data):
        images = validated_data.pop("product_images", [])
        if not validated_data.get("sku"):
            validated_data["sku"] = f"GC-{secrets.token_hex(8).upper()}"
        product = Product.objects.create(**validated_data)
        for image in images:
            ProductImage.objects.create(product=product, **image)
        return product

    def update(self, instance, validated_data):
        images = validated_data.pop("product_images", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if images is not None:
            instance.product_images.all().delete()
            for image in images:
                ProductImage.objects.create(product=instance, **image)
        return instance
