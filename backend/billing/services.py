"""Atomic wallet, subscription, NOWPayments IPN, and renewal services."""

import hashlib
import hmac
import json
import logging
from datetime import timedelta
from decimal import Decimal

import httpx
import nh3
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.models import Profile
from billing.models import PaymentHistory, SubscriptionSettings

logger = logging.getLogger(__name__)

ALLOWED_HTML_TAGS = {
    "p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "code", "pre", "blockquote", "a", "h3", "h4",
}


def sanitize_html(raw: str) -> str:
    return nh3.clean(raw or "", tags=ALLOWED_HTML_TAGS)


class BillingError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@transaction.atomic
def subscribe_or_refill_premium(user, is_auto: bool = False) -> tuple[Profile, PaymentHistory]:
    """Atomically purchase or refill Premium subscription using wallet USDT balance."""
    sub_settings = SubscriptionSettings.get_solo()
    price = sub_settings.effective_price
    profile = Profile.objects.select_for_update().get(user=user)
    now = timezone.now()

    is_active_premium = (
        profile.subscription == Profile.SUBSCRIPTION_PREMIUM
        and profile.subscription_end_date is not None
        and profile.subscription_end_date > now
    )

    if is_active_premium and profile.tokens > 0 and not is_auto:
        raise BillingError("You already have an active Premium plan with remaining tokens.")

    if profile.balance < price:
        raise BillingError(
            f"Insufficient wallet balance. Required: {price:.2f} USDT, available: {profile.balance:.2f} USDT."
        )

    payment_type = PaymentHistory.TYPE_REFILL if is_active_premium else PaymentHistory.TYPE_SUBSCRIPTION
    tx_prefix = "AUTO-REFILL" if is_auto else ("REFILL" if is_active_premium else "SUB")

    profile.balance -= price
    profile.subscription = Profile.SUBSCRIPTION_PREMIUM
    profile.subscription_start_date = now
    profile.subscription_end_date = now + timedelta(days=sub_settings.duration_days)
    profile.tokens = sub_settings.premium_tier_tokens
    profile.max_tokens = sub_settings.premium_tier_tokens
    profile.save()

    payment = PaymentHistory.objects.create(
        user=user,
        payment_type=payment_type,
        currency="USDT",
        amount=price,
        payment_method="Auto-Refill" if is_auto else "Wallet Balance",
        transaction_id=f"{tx_prefix}-{user.id}-{int(now.timestamp())}",
        status=PaymentHistory.STATUS_SUCCESSFUL,
        payment_note=f"Premium plan activated ({sub_settings.premium_tier_tokens} signal tokens)",
        balance_applied=True,
    )
    return profile, payment


@transaction.atomic
def submit_manual_deposit(user, transaction_id: str, amount: Decimal | None = None, payment_note: str = "") -> PaymentHistory:
    tx_id = transaction_id.strip()
    if PaymentHistory.objects.filter(user=user, transaction_id__iexact=tx_id).exists():
        raise BillingError("This Binance Order / Transaction ID has already been submitted.")

    return PaymentHistory.objects.create(
        user=user,
        payment_type=PaymentHistory.TYPE_DEPOSIT,
        currency="USDT",
        amount=amount,
        payment_method="Binance Pay",
        transaction_id=tx_id,
        status=PaymentHistory.STATUS_PENDING,
        payment_note=payment_note.strip(),
        balance_applied=False,
    )


@transaction.atomic
def review_manual_deposit(
    payment_id: int,
    decision: str,
    amount: Decimal | None = None,
    remark: str = "",
) -> PaymentHistory:
    """Admin approves or rejects a pending deposit atomically without double-crediting."""
    payment = PaymentHistory.objects.select_for_update().select_related("user").get(pk=payment_id)

    if payment.payment_type != PaymentHistory.TYPE_DEPOSIT:
        raise BillingError("Only deposit entries can be approved or rejected.")

    if payment.status == PaymentHistory.STATUS_SUCCESSFUL and payment.balance_applied:
        raise BillingError("This deposit has already been approved and credited.")

    if decision == "approve":
        final_amount = amount if amount is not None else payment.amount
        if final_amount is None or final_amount <= Decimal("0.00"):
            raise BillingError("A valid positive USDT amount is required to approve a deposit.")

        profile = Profile.objects.select_for_update().get(user=payment.user)
        profile.balance += final_amount
        profile.save(update_fields=["balance", "updated_at"])

        payment.amount = final_amount
        payment.status = PaymentHistory.STATUS_SUCCESSFUL
        payment.balance_applied = True
        payment.remark = remark.strip() or "Approved by administrator"
        payment.save()
        return payment

    if decision == "reject":
        payment.status = PaymentHistory.STATUS_CANCELLED
        payment.remark = remark.strip() or "Rejected by administrator"
        payment.save()
        return payment

    raise BillingError("Decision must be 'approve' or 'reject'.")


def create_nowpayments_invoice(user, amount: Decimal, payment_note: str = "") -> tuple[PaymentHistory, str]:
    """Create a pending deposit and request a NOWPayments hosted crypto invoice."""
    if amount < Decimal("5.00"):
        raise BillingError("Minimum NOWPayments deposit is 5.00 USDT.")

    api_key = settings.NOWPAYMENTS_API_KEY
    if not api_key:
        raise BillingError(
            "NOWPayments gateway is not configured on this server. Use Manual Binance Pay or configure NOWPAYMENTS_API_KEY.",
            status_code=503,
        )

    now = timezone.now()
    payment = PaymentHistory.objects.create(
        user=user,
        payment_type=PaymentHistory.TYPE_DEPOSIT,
        currency="USDT",
        amount=amount,
        payment_method="NOWPayments",
        transaction_id=f"NP-PENDING-{user.id}-{int(now.timestamp())}",
        status=PaymentHistory.STATUS_PENDING,
        payment_note=payment_note.strip(),
        pay_currency=settings.NOWPAYMENTS_PAY_CURRENCY,
    )

    base_url = (
        "https://api-sandbox.nowpayments.io/v1/invoice"
        if settings.NOWPAYMENTS_SANDBOX
        else "https://api.nowpayments.io/v1/invoice"
    )
    payload = {
        "price_amount": float(amount),
        "price_currency": "usd",
        "pay_currency": settings.NOWPAYMENTS_PAY_CURRENCY,
        "ipn_callback_url": f"{settings.BACKEND_URL}/api/v1/billing/deposits/nowpayments/ipn/",
        "order_id": str(payment.payment_id),
        "order_description": f"BinaryFusion Wallet Deposit ({user.username})",
        "success_url": f"{settings.FRONTEND_URL}/dashboard/billing?success=Deposit+submitted+via+NOWPayments",
        "cancel_url": f"{settings.FRONTEND_URL}/dashboard/billing?warning=Crypto+payment+cancelled",
    }

    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                base_url,
                json=payload,
                headers={"x-api-key": api_key, "Content-Type": "application/json"},
            )
            data = resp.json()
    except Exception as exc:
        payment.status = PaymentHistory.STATUS_CANCELLED
        payment.remark = f"Gateway connection error: {exc}"
        payment.save(update_fields=["status", "remark", "last_updated"])
        raise BillingError("Could not connect to NOWPayments gateway.", status_code=502) from exc

    if resp.status_code == 200 and data.get("invoice_url"):
        payment.nowpayments_invoice_id = str(data.get("id", ""))
        payment.transaction_id = str(data.get("id", payment.transaction_id))
        payment.invoice_url = data["invoice_url"]
        payment.save(
            update_fields=["nowpayments_invoice_id", "transaction_id", "invoice_url", "last_updated"]
        )
        return payment, data["invoice_url"]

    payment.status = PaymentHistory.STATUS_CANCELLED
    payment.remark = f"Gateway error: {data.get('message', 'Unknown error')}"
    payment.save(update_fields=["status", "remark", "last_updated"])
    raise BillingError(f"NOWPayments error: {data.get('message', 'Invoice creation failed')}", status_code=502)


def verify_nowpayments_signature(payload_dict: dict, received_sig: str) -> bool:
    """Verify NOWPayments HMAC-SHA512 webhook signature."""
    secret = settings.NOWPAYMENTS_IPN_SECRET
    if not secret or not received_sig:
        return False
    sorted_params = dict(sorted(payload_dict.items()))
    canonical = json.dumps(sorted_params, separators=(",", ":"))
    calculated = hmac.new(
        secret.encode("utf-8"),
        canonical.encode("utf-8"),
        hashlib.sha512,
    ).hexdigest()
    return hmac.compare_digest(calculated, received_sig)


@transaction.atomic
def process_nowpayments_ipn(payload: dict) -> PaymentHistory:
    """Idempotently process a verified NOWPayments IPN callback with row-level locks."""
    order_id = payload.get("order_id")
    if not order_id:
        raise BillingError("Missing order_id in IPN payload.")

    try:
        payment = PaymentHistory.objects.select_for_update().select_related("user").get(payment_id=order_id)
    except PaymentHistory.DoesNotExist as exc:
        raise BillingError("Order not found.", status_code=404) from exc

    np_status = str(payload.get("payment_status", "")).lower()
    np_payment_id = str(payload.get("payment_id", "") or "")
    actually_paid = payload.get("actually_paid")
    pay_currency = str(payload.get("pay_currency", "") or "")

    if np_payment_id:
        payment.nowpayments_payment_id = np_payment_id
        payment.transaction_id = np_payment_id
    if pay_currency:
        payment.pay_currency = pay_currency
    if actually_paid is not None:
        try:
            payment.actually_paid = Decimal(str(actually_paid))
        except Exception:
            pass

    if np_status in {"finished", "confirmed"}:
        if not payment.balance_applied and payment.amount is not None:
            profile = Profile.objects.select_for_update().get(user=payment.user)
            profile.balance += payment.amount
            profile.save(update_fields=["balance", "updated_at"])
            payment.balance_applied = True
        payment.status = PaymentHistory.STATUS_SUCCESSFUL
        payment.remark = f"Auto-confirmed via NOWPayments IPN ({np_status})"
        payment.save()
    elif np_status == "partially_paid":
        payment.status = PaymentHistory.STATUS_PARTIALLY_PAID
        payment.remark = (
            f"Partial payment received: {actually_paid} {pay_currency.upper()}. "
            f"Target was {payment.amount} USDT."
        )
        payment.save()
    elif np_status in {"failed", "expired", "refunded"}:
        if not payment.balance_applied:
            payment.status = PaymentHistory.STATUS_CANCELLED
            payment.remark = f"NOWPayments IPN status: {np_status}"
            payment.save()

    return payment


def _process_expired_profile(
    profile_id: int,
    sub_settings: SubscriptionSettings | None = None,
    now=None,
) -> str | None:
    """Atomically auto-renew or downgrade a single expired Premium profile.

    Returns ``"renewed"``, ``"downgraded"``, or ``None`` if not expired.
    """
    now = now or timezone.now()
    sub_settings = sub_settings or SubscriptionSettings.get_solo()
    price = sub_settings.effective_price

    with transaction.atomic():
        profile = Profile.objects.select_for_update().select_related("user").get(pk=profile_id)
        if profile.subscription != Profile.SUBSCRIPTION_PREMIUM:
            return None
        if not profile.subscription_end_date or profile.subscription_end_date >= now:
            return None

        if profile.auto_renew_subscription and profile.balance >= price:
            profile.balance -= price
            profile.subscription_start_date = now
            profile.subscription_end_date = now + timedelta(days=sub_settings.duration_days)
            profile.tokens = sub_settings.premium_tier_tokens
            profile.max_tokens = sub_settings.premium_tier_tokens
            profile.save()

            PaymentHistory.objects.create(
                user=profile.user,
                payment_type=PaymentHistory.TYPE_SUBSCRIPTION,
                currency="USDT",
                amount=price,
                payment_method="Auto-Renewal",
                transaction_id=f"AUTO-RENEW-{profile.user_id}-{int(now.timestamp())}",
                status=PaymentHistory.STATUS_SUCCESSFUL,
                payment_note="Auto-renewed Premium subscription",
                balance_applied=True,
            )
            return "renewed"

        if profile.auto_renew_subscription:
            PaymentHistory.objects.create(
                user=profile.user,
                payment_type=PaymentHistory.TYPE_SUBSCRIPTION,
                currency="USDT",
                amount=price,
                payment_method="Auto-Renewal",
                transaction_id=f"AUTO-RENEW-FAIL-{profile.user_id}-{int(now.timestamp())}",
                status=PaymentHistory.STATUS_CANCELLED,
                payment_note="Auto-renewal failed: insufficient wallet balance",
                remark="Auto-renew disabled automatically",
                balance_applied=False,
            )
            profile.auto_renew_subscription = False

        profile.subscription = Profile.SUBSCRIPTION_FREE
        profile.subscription_start_date = None
        profile.subscription_end_date = None
        profile.tokens = sub_settings.free_tier_tokens
        profile.max_tokens = sub_settings.free_tier_tokens
        profile.save()
        return "downgraded"


def ensure_user_subscription_fresh(user) -> str | None:
    """Just-in-time expiry check for an active user with zero write overhead unless expired."""
    if not user or not getattr(user, "is_authenticated", False):
        return None
    profile, _ = Profile.objects.get_or_create(user=user)
    if (
        profile.subscription != Profile.SUBSCRIPTION_PREMIUM
        or not profile.subscription_end_date
        or profile.subscription_end_date >= timezone.now()
    ):
        return None

    outcome = _process_expired_profile(profile.pk)
    if outcome:
        profile.refresh_from_db()
        user.profile = profile
    return outcome


def check_expired_subscriptions() -> dict:
    """Daily scheduled task: auto-renew eligible expired Premium users or downgrade to Free."""
    now = timezone.now()
    sub_settings = SubscriptionSettings.get_solo()

    expired_ids = list(
        Profile.objects.filter(
            subscription=Profile.SUBSCRIPTION_PREMIUM,
            subscription_end_date__lt=now,
        ).values_list("id", flat=True)
    )

    renewed = 0
    downgraded = 0

    for profile_id in expired_ids:
        outcome = _process_expired_profile(profile_id, sub_settings=sub_settings, now=now)
        if outcome == "renewed":
            renewed += 1
        elif outcome == "downgraded":
            downgraded += 1

    return {
        "checked_at": now.isoformat(),
        "processed": len(expired_ids),
        "renewed": renewed,
        "downgraded": downgraded,
    }

