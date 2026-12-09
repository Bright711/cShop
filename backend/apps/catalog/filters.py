import django_filters
from django.db.models import Q

from .models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method="filter_category")
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    featured = django_filters.BooleanFilter(field_name="is_featured")
    store = django_filters.CharFilter(field_name="store__username")

    class Meta:
        model = Product
        fields = ("category", "min_price", "max_price", "featured", "store")

    def filter_category(self, queryset, name, value):
        return queryset.filter(Q(category__slug=value) | Q(category__name__iexact=value))
