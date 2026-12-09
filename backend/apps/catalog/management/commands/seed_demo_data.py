from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.catalog.models import Category, Product, Store


PRODUCTS = (
    ("Modern table lamp", "Decoration", "40.00", "29.00"),
    ("Smart speaker gray", "Speakers", "50.00", "29.00"),
    ("Smart watch white", "Watch", "60.00", "29.00"),
    ("Wireless headphones", "Headphones", "70.00", "29.00"),
    ("Smart watch black", "Watch", "49.00", "29.00"),
    ("Security camera", "Camera", "59.00", "29.00"),
    ("Smart Pen for iPad", "Accessories", "89.00", "49.00"),
    ("Home Theater", "Speakers", "99.00", "79.00"),
    ("Wireless earbuds", "Earbuds", "89.00", "59.00"),
    ("Smart watch", "Watch", "179.00", "129.00"),
    ("RGB gaming mouse", "Mouse", "39.00", "29.00"),
    ("Smart home cleaner", "Home", "199.00", "149.00"),
)


class Command(BaseCommand):
    help = "Create a clearly labeled local demo store, categories, and sample catalogue."

    @transaction.atomic
    def handle(self, *args, **options):
        user_model = get_user_model()
        owner, _ = user_model.objects.get_or_create(
            email="demo-store@example.invalid",
            defaults={
                "first_name": "GoCart",
                "last_name": "Demo Store",
                "role": user_model.Role.SELLER,
            },
        )
        if owner.has_usable_password():
            owner.set_unusable_password()
            owner.save(update_fields=("password",))
        store, _ = Store.objects.get_or_create(
            owner=owner,
            defaults={
                "name": "GoCart Demo Store",
                "username": "gocart-demo",
                "description": "Development sample catalogue. Replace before launch.",
                "email": owner.email,
                "status": Store.Status.APPROVED,
                "is_active": True,
            },
        )

        for name, category_name, mrp, price in PRODUCTS:
            category, _ = Category.objects.get_or_create(
                name=category_name,
                defaults={"slug": category_name.lower().replace(" ", "-")},
            )
            Product.objects.get_or_create(
                sku=f"DEMO-{category.slug.upper()[:8]}-{name.lower().replace(' ', '-')[:20]}",
                defaults={
                    "store": store,
                    "category": category,
                    "name": name,
                    "slug": name.lower().replace(" ", "-"),
                    "description": f"{name}, available from the local GoCart demo catalogue.",
                    "mrp": Decimal(mrp),
                    "price": Decimal(price),
                    "stock_quantity": 20,
                    "is_active": True,
                    "is_featured": name in {"Wireless headphones", "Smart speaker gray"},
                },
            )

        self.stdout.write(self.style.SUCCESS(
            f"Seeded {len(PRODUCTS)} sample products in {store.name}. No user password was created."
        ))
