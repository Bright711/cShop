from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdminOrStoreOwner(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user and user.is_authenticated and (user.is_staff or user.role == "seller")
        )

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if request.user.is_staff:
            return True
        store = getattr(obj, "store", obj)
        return bool(
            request.user.is_authenticated
            and getattr(store, "owner_id", None) == request.user.id
        )
