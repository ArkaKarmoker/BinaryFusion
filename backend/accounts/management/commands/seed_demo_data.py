"""Idempotent management command to seed or reset rich BinaryFusion v2 demo sandbox data."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from accounts.demo_sandbox import reset_demo_sandbox
from accounts.models import DemoSandboxState

User = get_user_model()


class Command(BaseCommand):
    help = (
        "Seed rich BinaryFusion v2 demo sandbox data (6 demo accounts, 18 analyses across 7 days, "
        "10 payment records, 5 support tickets, 7 newsletter subscribers). Use --reset to force reset."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Force reset all demo accounts and demo transactional records back to pristine state.",
        )

    def handle(self, *args, **options):
        force_reset = options.get("reset", False)
        already_seeded = (
            DemoSandboxState.objects.exists()
            and User.objects.filter(username="trader").exists()
            and User.objects.filter(username="admin").exists()
        )

        if already_seeded and not force_reset:
            self.stdout.write(
                self.style.SUCCESS(
                    "BinaryFusion v2 demo sandbox already initialized (pass --reset to force restore)."
                )
            )
            return

        summary = reset_demo_sandbox(seed_calendar_fallback=True)
        self.stdout.write(
            self.style.SUCCESS(
                f"BinaryFusion v2 demo sandbox ready! "
                f"({summary['seeded_users']} users, {summary['seeded_predictions']} analyses, "
                f"{summary['seeded_payments']} payments, {summary['seeded_tickets']} tickets)"
            )
        )
        self.stdout.write("  Demo Trader: trader / Trader@1234")
        self.stdout.write("  Demo Admin : admin  / Admin@1234")
