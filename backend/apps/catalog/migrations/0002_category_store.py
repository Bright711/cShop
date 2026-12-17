import django.db.models.deletion
from django.db import migrations, models


def assign_single_store_categories(apps, schema_editor):
    Category = apps.get_model("catalog", "Category")
    for category in Category.objects.all().iterator():
        store_ids = list(category.products.values_list("store_id", flat=True).distinct()[:2])
        if len(store_ids) == 1:
            Category.objects.filter(pk=category.pk).update(store_id=store_ids[0])


class Migration(migrations.Migration):

    dependencies = [
        ("catalog", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="category",
            name="store",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="categories",
                to="catalog.store",
            ),
        ),
        migrations.RunPython(assign_single_store_categories, migrations.RunPython.noop),
    ]
