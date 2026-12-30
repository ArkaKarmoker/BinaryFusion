"""Modern Django Unfold admin configuration for Users and Profiles."""

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from unfold.admin import ModelAdmin, StackedInline

from accounts.models import NewsletterSubscriber, Profile

User = get_user_model()


class ProfileInline(StackedInline):
    model = Profile
    can_delete = False
    verbose_name_plural = "Trader Profile"


class BinaryFusionUserAdmin(BaseUserAdmin, ModelAdmin):
    inlines = (ProfileInline,)
    list_display = ("username", "email", "first_name", "uid", "subscription", "tokens", "balance", "is_staff")
    list_filter = ("profile__subscription", "is_staff", "is_active", "date_joined")
    search_fields = ("username", "email", "first_name", "profile__uid")

    @admin.display(description="UID")
    def uid(self, obj):
        return getattr(getattr(obj, "profile", None), "uid", "-")

    @admin.display(description="Plan")
    def subscription(self, obj):
        return getattr(getattr(obj, "profile", None), "subscription", "-")

    @admin.display(description="Tokens")
    def tokens(self, obj):
        return getattr(getattr(obj, "profile", None), "tokens", 0)

    @admin.display(description="Balance (USDT)")
    def balance(self, obj):
        return getattr(getattr(obj, "profile", None), "balance", "0.00")


admin.site.unregister(User)
admin.site.register(User, BinaryFusionUserAdmin)


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(ModelAdmin):
    list_display = ("email", "is_active", "subscribed_at")
    search_fields = ("email",)
    list_filter = ("is_active", "subscribed_at")

