"""Signals for automatic Profile creation."""

from django.contrib.auth import get_user_model
from django.db.models.signals import post_save
from django.dispatch import receiver

from accounts.models import Profile, generate_permanent_uid

User = get_user_model()


@receiver(post_save, sender=User)
def ensure_user_profile(sender, instance, created, **kwargs):
    if created:
        uid = generate_permanent_uid()
        while Profile.objects.filter(uid=uid).exists():
            uid = generate_permanent_uid()
        Profile.objects.get_or_create(
            user=instance,
            defaults={
                "uid": uid,
                "tokens": Profile.FREE_TIER_TOKENS,
                "max_tokens": Profile.FREE_TIER_TOKENS,
            },
        )
