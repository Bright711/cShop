from django.contrib import admin

from .models import Category, Product, ProductImage, Store


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "created_at")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "sku", "category", "store", "condition", "price", "stock_quantity", "is_active")
    list_filter = ("is_active", "is_featured", "condition", "category")
    search_fields = ("name", "sku", "store__name")
    inlines = (ProductImageInline,)


@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ("name", "username", "owner", "status", "is_active", "created_at")
    list_filter = ("status", "is_active")
    search_fields = ("name", "username", "owner__email")
