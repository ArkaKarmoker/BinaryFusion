"""Anti-destruction Demo Sandbox guards, realistic seed data, and 1-hour atomic auto-reset."""

import logging
import secrets
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.db import connection, transaction
from django.utils import timezone

from accounts.models import DemoSandboxState, IdempotencyRecord, NewsletterSubscriber, Profile
from billing.models import PaymentHistory, SiteContent, SubscriptionSettings
from config.cache_utils import safe_cache_delete, safe_cache_get, safe_cache_set
from predictor.models import EconomicCalendar, Prediction
from support.models import SupportTicket

logger = logging.getLogger(__name__)
User = get_user_model()

DEMO_LOGIN_USERNAMES = frozenset({"admin", "trader"})
DEMO_PEER_USERNAMES = frozenset({"elena_fx", "marcus_quant", "sara_crypto", "david_macro"})
ALL_DEMO_USERNAMES = DEMO_LOGIN_USERNAMES | DEMO_PEER_USERNAMES

DEMO_NEWSLETTER_EMAILS = (
    "elena.rostova@quantdesk.io",
    "marcus.chen@macroalpha.co",
    "sara.patel@fxflow.io",
    "david.kim@swinglab.dev",
    "lucas.meyer@zurichfx.ch",
    "amira.hassan@pipvault.io",
    "john.doe@binaryfusion.trade",
)
DEMO_NEWSLETTER_SET = frozenset(DEMO_NEWSLETTER_EMAILS)

DEMO_MAX_MANUAL_CREDIT = Decimal("250.00")
DEMO_MAX_TOTAL_USERS = 25
DEMO_MAX_OPEN_TICKETS_PER_USER = 10

CACHE_KEY_NEXT_RESET = "demo_sandbox_next_reset_iso"


def is_sandbox_enabled() -> bool:
    return bool(getattr(settings, "DEMO_SANDBOX_MODE", True))


def get_reset_interval_minutes() -> int:
    return max(5, int(getattr(settings, "DEMO_RESET_INTERVAL_MINUTES", 60)))


def is_demo_account(user) -> bool:
    """True for the shared 1-click demo login accounts ('admin' and 'trader')."""
    if not is_sandbox_enabled() or not user or not getattr(user, "is_authenticated", False):
        return False
    return (user.username or "").lower() in DEMO_LOGIN_USERNAMES


def is_protected_demo_user(user) -> bool:
    """True for any core seeded demo account (login accounts + realistic peer traders)."""
    if not is_sandbox_enabled() or not user:
        return False
    return (getattr(user, "username", "") or "").lower() in ALL_DEMO_USERNAMES


def get_demo_next_reset_at() -> str | None:
    """Return ISO timestamp of the next scheduled hourly demo reset (cached for fast reads)."""
    if not is_sandbox_enabled():
        return None
    cached = safe_cache_get(CACHE_KEY_NEXT_RESET)
    if cached:
        return cached
    state = DemoSandboxState.objects.first()
    if not state:
        return None
    interval = timedelta(minutes=get_reset_interval_minutes())
    next_reset = state.last_reset_at + interval
    ttl = max(30, int((next_reset - timezone.now()).total_seconds()))
    iso = next_reset.isoformat()
    safe_cache_set(CACHE_KEY_NEXT_RESET, iso, timeout=min(ttl, 3600))
    return iso


def _build_indicators(direction: str, conf: int) -> list[dict]:
    """Generate a realistic 8-indicator technical breakdown matching the v2 engine schema."""
    bull = direction == "UP"
    primary = "BULLISH" if bull else "BEARISH"
    alt = "NEUTRAL"
    return [
        {
            "key": "rsi",
            "name": "RSI (14)",
            "sentiment": primary,
            "confidence": min(95, conf + 4),
            "summary": "Oversold rebound momentum" if bull else "Overbought momentum roll-over",
            "values": {"rsi": 31.4 if bull else 72.8},
        },
        {
            "key": "macd",
            "name": "MACD (12,26,9)",
            "sentiment": primary,
            "confidence": conf,
            "summary": "Positive histogram above signal" if bull else "Negative histogram below signal",
            "values": {"macd": 0.0018 if bull else -0.0021, "signal": 0.0011 if bull else -0.0012, "histogram": 0.0007 if bull else -0.0009},
        },
        {
            "key": "ema",
            "name": "EMA Crossover (10/20)",
            "sentiment": primary,
            "confidence": conf,
            "summary": "EMA 10 > EMA 20 trend alignment" if bull else "EMA 10 < EMA 20 under resistance",
            "values": {"ema_fast": 1.0845 if bull else 1.0812, "ema_slow": 1.0829 if bull else 1.0834},
        },
        {
            "key": "adx",
            "name": "ADX (14)",
            "sentiment": primary,
            "confidence": max(60, conf - 5),
            "summary": "Directional strength expanding (+DI dominant)" if bull else "Directional strength expanding (-DI dominant)",
            "values": {"adx": 29.4, "plus_di": 31.2 if bull else 14.6, "minus_di": 13.8 if bull else 32.5},
        },
        {
            "key": "ichimoku",
            "name": "Ichimoku Cloud",
            "sentiment": primary,
            "confidence": conf,
            "summary": "Price holding above Kumo cloud" if bull else "Price trading below Kumo cloud",
            "values": {"tenkan": 1.0840, "kijun": 1.0825},
        },
        {
            "key": "bollinger",
            "name": "Bollinger Bands (20,2)",
            "sentiment": alt,
            "confidence": 55,
            "summary": "Mid-band expansion within normal volatility",
            "values": {"percent_b": 0.68 if bull else 0.31},
        },
        {
            "key": "stochastic",
            "name": "Stochastic (14,3,3)",
            "sentiment": primary if conf >= 78 else alt,
            "confidence": max(58, conf - 8),
            "summary": "%K crossed above %D" if bull else "%K crossed below %D",
            "values": {"k": 26.5 if bull else 78.2, "d": 21.8 if bull else 81.9},
        },
        {
            "key": "atr",
            "name": "ATR Volatility (14)",
            "sentiment": alt,
            "confidence": 65,
            "summary": "Calibrated 1.5x SL / 2.0x TP protection band",
            "values": {"atr_pct": 0.18},
        },
    ]


def _ensure_john_doe_avatar(profile: Profile) -> None:
    """Attach the AI-generated John Doe portrait once (avoids redundant S3 uploads on reset)."""
    demo_avatar_asset = Path(__file__).resolve().parent / "assets" / "john_doe_avatar.jpg"
    if not demo_avatar_asset.exists():
        return
    has_avatar = bool(profile.avatar and profile.avatar.name)
    if has_avatar:
        try:
            if profile.avatar.storage.exists(profile.avatar.name):
                return
        except Exception:
            pass
    profile.avatar.save(
        "john_doe.jpg",
        ContentFile(demo_avatar_asset.read_bytes()),
        save=True,
    )


def reset_demo_sandbox(seed_calendar_fallback: bool = True) -> dict:
    """Atomically restore all demo accounts, settings, and rich 7-day sample records."""
    now = timezone.now()

    with transaction.atomic():
        # 1. Restore singleton billing & deposit settings
        sub_settings = SubscriptionSettings.get_solo()
        sub_settings.price = Decimal("10.00")
        sub_settings.discounted_price = Decimal("5.00")
        sub_settings.is_discounted = True
        sub_settings.free_tier_tokens = 10
        sub_settings.premium_tier_tokens = 100
        sub_settings.duration_days = 30
        sub_settings.save()

        site_content = SiteContent.get_solo()
        site_content.binance_pay_id = "DEMO-BINANCE-PAY"
        site_content.deposit_instructions = (
            "<ol>"
            "<li>Open Binance App and navigate to <strong>Binance Pay → Send</strong>.</li>"
            "<li>Scan the Demo QR code or follow the deposit steps below.</li>"
            "<li>Send your desired amount in <strong>USDT</strong> (minimum 5 USDT).</li>"
            "<li>Copy the Binance Order ID / Transaction ID and submit it below for verification.</li>"
            "</ol>"
        )
        site_content.save()

        # 2. Ensure core demo accounts with exact pristine credentials & profiles
        demo_specs = [
            {
                "username": "admin",
                "email": "admin@binaryfusion.trade",
                "password": "Admin@1234",
                "first_name": "Arka",
                "last_name": "Admin",
                "is_staff": True,
                "is_superuser": False,
                "is_active": True,
                "telegram": "@binaryfusion_ops",
                "phone": "+8801711000000",
                "subscription": Profile.SUBSCRIPTION_PREMIUM,
                "start_offset_days": 30,
                "end_offset_days": 365,
                "tokens": 500,
                "max_tokens": 500,
                "balance": Decimal("250.00"),
                "auto_renew": True,
                "auto_refill": False,
            },
            {
                "username": "trader",
                "email": "trader@binaryfusion.trade",
                "password": "Trader@1234",
                "first_name": "John",
                "last_name": "Doe",
                "is_staff": False,
                "is_superuser": False,
                "is_active": True,
                "telegram": "@johndoe_trades",
                "phone": "+8801700000000",
                "subscription": Profile.SUBSCRIPTION_PREMIUM,
                "start_offset_days": 4,
                "end_offset_days": 26,
                "tokens": 82,
                "max_tokens": 100,
                "balance": Decimal("45.00"),
                "auto_renew": True,
                "auto_refill": False,
            },
            {
                "username": "elena_fx",
                "email": "elena.rostova@quantdesk.io",
                "password": secrets.token_urlsafe(24),
                "first_name": "Elena",
                "last_name": "Rostova",
                "is_staff": False,
                "is_superuser": False,
                "is_active": True,
                "telegram": "@elena_fxdesk",
                "phone": "+447700900412",
                "subscription": Profile.SUBSCRIPTION_PREMIUM,
                "start_offset_days": 11,
                "end_offset_days": 19,
                "tokens": 64,
                "max_tokens": 100,
                "balance": Decimal("115.00"),
                "auto_renew": True,
                "auto_refill": True,
            },
            {
                "username": "marcus_quant",
                "email": "marcus.chen@macroalpha.co",
                "password": secrets.token_urlsafe(24),
                "first_name": "Marcus",
                "last_name": "Chen",
                "is_staff": False,
                "is_superuser": False,
                "is_active": True,
                "telegram": "@mchen_macro",
                "phone": "+6591234567",
                "subscription": Profile.SUBSCRIPTION_PREMIUM,
                "start_offset_days": 27,
                "end_offset_days": 3,
                "tokens": 18,
                "max_tokens": 100,
                "balance": Decimal("60.00"),
                "auto_renew": True,
                "auto_refill": False,
            },
            {
                "username": "sara_crypto",
                "email": "sara.patel@fxflow.io",
                "password": secrets.token_urlsafe(24),
                "first_name": "Sara",
                "last_name": "Patel",
                "is_staff": False,
                "is_superuser": False,
                "is_active": True,
                "telegram": "@sarapatel_markets",
                "phone": "+14155550192",
                "subscription": Profile.SUBSCRIPTION_FREE,
                "start_offset_days": None,
                "end_offset_days": None,
                "tokens": 6,
                "max_tokens": 10,
                "balance": Decimal("12.50"),
                "auto_renew": False,
                "auto_refill": False,
            },
            {
                "username": "david_macro",
                "email": "david.kim@swinglab.dev",
                "password": secrets.token_urlsafe(24),
                "first_name": "David",
                "last_name": "Kim",
                "is_staff": False,
                "is_superuser": False,
                "is_active": False,
                "telegram": "@dkim_swing",
                "phone": "+821055550144",
                "subscription": Profile.SUBSCRIPTION_FREE,
                "start_offset_days": None,
                "end_offset_days": None,
                "tokens": 0,
                "max_tokens": 10,
                "balance": Decimal("0.00"),
                "auto_renew": False,
                "auto_refill": False,
            },
        ]

        users_by_name: dict[str, User] = {}
        for spec in demo_specs:
            user, created = User.objects.get_or_create(
                username=spec["username"],
                defaults={
                    "email": spec["email"],
                    "first_name": spec["first_name"],
                    "last_name": spec["last_name"],
                    "is_staff": spec["is_staff"],
                    "is_superuser": spec["is_superuser"],
                    "is_active": spec["is_active"],
                },
            )
            user.email = spec["email"]
            user.first_name = spec["first_name"]
            user.last_name = spec["last_name"]
            user.is_staff = spec["is_staff"]
            user.is_superuser = spec["is_superuser"]
            user.is_active = spec["is_active"]
            if created or spec["username"] in DEMO_LOGIN_USERNAMES:
                user.set_password(spec["password"])
            user.save()

            profile, _ = Profile.objects.get_or_create(user=user)
            profile.telegram = spec["telegram"]
            profile.phone = spec["phone"]
            profile.subscription = spec["subscription"]
            profile.subscription_start_date = (
                now - timedelta(days=spec["start_offset_days"])
                if spec["start_offset_days"] is not None
                else None
            )
            profile.subscription_end_date = (
                now + timedelta(days=spec["end_offset_days"])
                if spec["end_offset_days"] is not None
                else None
            )
            profile.tokens = spec["tokens"]
            profile.max_tokens = spec["max_tokens"]
            profile.balance = spec["balance"]
            profile.auto_renew_subscription = spec["auto_renew"]
            profile.auto_refill_tokens = spec["auto_refill"]
            profile.email_notifications = True
            profile.push_notifications = True
            profile.timezone = "UTC"
            profile.save()
            users_by_name[spec["username"]] = user

        # Attach John Doe's portrait if missing
        _ensure_john_doe_avatar(users_by_name["trader"].profile)

        # 3. Clean ONLY demo-owned transactional records (preserves real user signups!)
        demo_users = list(users_by_name.values())
        Prediction.objects.filter(user__in=demo_users).delete()
        PaymentHistory.objects.filter(user__in=demo_users).delete()
        SupportTicket.objects.filter(user__in=demo_users).delete()
        IdempotencyRecord.objects.filter(user__in=demo_users).delete()

        # 4. Seed 10 realistic payment ledger records (including 2 pending deposits for Admin review)
        payment_specs = [
            # (username, type, amount, method, tx_id, status, note, remark, pay_cur, paid, applied, days_ago)
            ("trader", PaymentHistory.TYPE_DEPOSIT, Decimal("50.00"), "NOWPayments", "DEMO-NP-5948201", PaymentHistory.STATUS_SUCCESSFUL, "Initial USDT BEP-20 wallet funding", "Auto-confirmed via NOWPayments IPN (finished)", "usdtbsc", Decimal("50.000000"), True, 6),
            ("trader", PaymentHistory.TYPE_SUBSCRIPTION, Decimal("5.00"), "Wallet Balance", "DEMO-SUB-0001", PaymentHistory.STATUS_SUCCESSFUL, "Premium plan activated (100 signal tokens)", "", "", None, True, 4),
            ("trader", PaymentHistory.TYPE_REFILL, Decimal("5.00"), "Wallet Balance", "DEMO-REF-0002", PaymentHistory.STATUS_SUCCESSFUL, "Early Premium token refill (100 tokens)", "", "", None, True, 2),
            ("trader", PaymentHistory.TYPE_BONUS, Decimal("5.00"), "Admin Console", "DEMO-BON-0003", PaymentHistory.STATUS_SUCCESSFUL, "Loyalty activity credit (+5.00 USDT)", "Issued by admin", "", None, True, 1),
            ("trader", PaymentHistory.TYPE_DEPOSIT, Decimal("20.00"), "Binance Pay", "DEMO-BNP-294810", PaymentHistory.STATUS_PENDING, "Manual Binance Pay transfer awaiting admin approval", "", "", None, False, 0),
            ("elena_fx", PaymentHistory.TYPE_DEPOSIT, Decimal("120.00"), "NOWPayments", "DEMO-NP-6182044", PaymentHistory.STATUS_SUCCESSFUL, "USDT BEP-20 funding for desk signals", "Auto-confirmed via NOWPayments IPN (finished)", "usdtbsc", Decimal("120.000000"), True, 5),
            ("elena_fx", PaymentHistory.TYPE_SUBSCRIPTION, Decimal("5.00"), "Wallet Balance", "DEMO-SUB-0004", PaymentHistory.STATUS_SUCCESSFUL, "Premium plan activated (100 signal tokens)", "", "", None, True, 5),
            ("marcus_quant", PaymentHistory.TYPE_SUBSCRIPTION, Decimal("5.00"), "Auto-Renewal", "DEMO-REN-0005", PaymentHistory.STATUS_SUCCESSFUL, "Auto-renewed Premium subscription", "", "", None, True, 3),
            ("marcus_quant", PaymentHistory.TYPE_DEPOSIT, Decimal("35.00"), "Binance Pay", "DEMO-BNP-773921", PaymentHistory.STATUS_PENDING, "Monthly wallet top-up before renewal", "", "", None, False, 0),
            ("sara_crypto", PaymentHistory.TYPE_DEPOSIT, Decimal("15.00"), "Binance Pay", "DEMO-BNP-109382", PaymentHistory.STATUS_CANCELLED, "Binance Pay transfer check", "Rejected: Order ID not found on statement", "", None, False, 2),
        ]
        for uname, ptype, amt, method, tx_id, st, note, remark, pcur, paid, applied, days_ago in payment_specs:
            p = PaymentHistory.objects.create(
                user=users_by_name[uname],
                payment_type=ptype,
                currency="USDT",
                amount=amt,
                payment_method=method,
                transaction_id=tx_id,
                status=st,
                payment_note=note,
                remark=remark,
                pay_currency=pcur,
                actually_paid=paid,
                balance_applied=applied,
            )
            ts = now - timedelta(days=days_ago, hours=(days_ago % 5) + 1)
            PaymentHistory.objects.filter(pk=p.pk).update(created_at=ts, last_updated=ts)

        # 5. Seed 18 realistic analyses spread across the last 7 days (makes Weekly Graphs look alive!)
        signal_specs = [
            # (username, asset, aclass, tf, dir, conf, entry, sl, tp, fb, days_ago, hours_ago)
            ("trader", "EURUSD=X", "FOREX", "15m", "UP", 81, Decimal("1.084200"), Decimal("1.081900"), Decimal("1.087250"), "LIKE", 6, 3),
            ("elena_fx", "GBPUSD=X", "FOREX", "1h", "DOWN", 76, Decimal("1.268400"), Decimal("1.271900"), Decimal("1.263700"), "LIKE", 6, 1),
            ("trader", "GC=F", "COMMODITY", "15m", "UP", 86, Decimal("2648.500000"), Decimal("2634.200000"), Decimal("2667.500000"), "LIKE", 5, 4),
            ("marcus_quant", "USDJPY=X", "FOREX", "5m", "DOWN", 74, Decimal("154.620000"), Decimal("154.980000"), Decimal("154.140000"), None, 5, 2),
            ("trader", "BTC-USD", "CRYPTO", "15m", "UP", 84, Decimal("94250.500000"), Decimal("93880.000000"), Decimal("94744.500000"), "LIKE", 4, 5),
            ("sara_crypto", "SOL-USD", "CRYPTO", "5m", "UP", 79, Decimal("198.400000"), Decimal("195.800000"), Decimal("201.850000"), "LIKE", 4, 2),
            ("trader", "NVDA", "STOCK", "1h", "UP", 88, Decimal("138.450000"), Decimal("135.100000"), Decimal("142.900000"), "LIKE", 3, 6),
            ("trader", "GBPUSD=X", "FOREX", "5m", "DOWN", 72, Decimal("1.264100"), Decimal("1.266400"), Decimal("1.261050"), "DISLIKE", 3, 2),
            ("elena_fx", "EURUSD=X", "FOREX", "15m", "UP", 80, Decimal("1.086100"), Decimal("1.084000"), Decimal("1.088900"), "LIKE", 3, 1),
            ("trader", "ETH-USD", "CRYPTO", "15m", "DOWN", 77, Decimal("3312.400000"), Decimal("3348.200000"), Decimal("3264.600000"), "LIKE", 2, 7),
            ("trader", "AAPL", "STOCK", "1h", "UP", 75, Decimal("229.800000"), Decimal("226.400000"), Decimal("234.300000"), None, 2, 3),
            ("marcus_quant", "GC=F", "COMMODITY", "1h", "UP", 85, Decimal("2662.100000"), Decimal("2646.500000"), Decimal("2682.900000"), "LIKE", 2, 1),
            ("trader", "USDJPY=X", "FOREX", "5m", "UP", 83, Decimal("153.880000"), Decimal("153.540000"), Decimal("154.330000"), "LIKE", 1, 8),
            ("trader", "EURUSD=X", "FOREX", "5m", "DOWN", 73, Decimal("1.082500"), Decimal("1.084600"), Decimal("1.079700"), None, 1, 5),
            ("trader", "BTC-USD", "CRYPTO", "5m", "UP", 87, Decimal("95410.000000"), Decimal("94960.000000"), Decimal("96010.000000"), "LIKE", 1, 2),
            ("elena_fx", "AUDUSD=X", "FOREX", "15m", "DOWN", 71, Decimal("0.652400"), Decimal("0.654200"), Decimal("0.650000"), None, 1, 1),
            ("trader", "GC=F", "COMMODITY", "5m", "UP", 82, Decimal("2671.400000"), Decimal("2661.800000"), Decimal("2684.200000"), "LIKE", 0, 3),
            ("sara_crypto", "ETH-USD", "CRYPTO", "15m", "UP", 78, Decimal("3388.600000"), Decimal("3352.000000"), Decimal("3437.400000"), None, 0, 1),
        ]
        for uname, asset, aclass, tf, direction, conf, entry, sl, tp, fb, days_ago, hours_ago in signal_specs:
            bull = direction == "UP"
            p = Prediction.objects.create(
                user=users_by_name[uname],
                asset=asset,
                asset_class=aclass,
                timeframe=tf,
                direction=direction,
                confidence=conf,
                entry_price=entry,
                stop_loss=sl,
                take_profit=tp,
                risk_reward=Decimal("1.33"),
                consensus={
                    "bullish": 5 if bull else 1,
                    "bearish": 1 if bull else 5,
                    "neutral": 2,
                    "total": 8,
                },
                indicators=_build_indicators(direction, conf),
                ai_reasoning=(
                    f"Multi-indicator consensus confirms {'bullish' if bull else 'bearish'} momentum on "
                    f"{asset} ({tf}) with a calibrated 1:1.33 ATR risk profile."
                ),
                data_source="binance" if aclass == "CRYPTO" else "yahoo",
                feedback=fb,
            )
            ts = now - timedelta(days=days_ago, hours=hours_ago)
            Prediction.objects.filter(pk=p.pk).update(created_at=ts)

        # 6. Seed 5 realistic Support Tickets (2 open, 1 in_progress, 2 resolved)
        ticket_specs = [
            (
                "trader",
                "Question about Binance Pay confirmation time",
                SupportTicket.ISSUE_BILLING,
                "<p>Hi team, how quickly are manual Binance Pay deposits verified by admins?</p>",
                SupportTicket.STATUS_RESOLVED,
                "<p>Manual Binance Pay deposits are typically verified within <strong>5–15 minutes</strong>. For instant 24/7 automated deposits, you can also use NOWPayments USDT (BEP-20).</p>",
                3,
            ),
            (
                "trader",
                "ATR Stop-Loss multiplier on Gold (GC=F) 5m",
                SupportTicket.ISSUE_TECHNICAL,
                "<p>Is the Stop-Loss on Gold Futures always calculated using 1.5× ATR(14) across all timeframes?</p>",
                SupportTicket.STATUS_IN_PROGRESS,
                "<p>Yes — our engine applies <strong>1.5× ATR(14)</strong> for Stop-Loss and <strong>2.0× ATR(14)</strong> for Take-Profit, giving a consistent 1:1.33 volatility-adjusted profile.</p>",
                1,
            ),
            (
                "elena_fx",
                "Request for EUR/GBP custom watchlist pin",
                SupportTicket.ISSUE_GENERAL,
                "<p>Would love to pin custom Forex crosses inside the Terminal Quick Pick bar in an upcoming release.</p>",
                SupportTicket.STATUS_OPEN,
                "",
                0,
            ),
            (
                "marcus_quant",
                "Verify Auto-Renew balance before cycle end",
                SupportTicket.ISSUE_BILLING,
                "<p>My Premium plan expires in 3 days and I submitted a 35 USDT Binance Pay deposit. Please verify so auto-renew runs smoothly.</p>",
                SupportTicket.STATUS_OPEN,
                "",
                0,
            ),
            (
                "sara_crypto",
                "Confirming Neutral Shield token refund",
                SupportTicket.ISSUE_TECHNICAL,
                "<p>Just checking — when indicators tie on a neutral reading, does it deduct a token?</p>",
                SupportTicket.STATUS_RESOLVED,
                "<p>Never! Neutral Shield guarantees <strong>0 tokens deducted</strong> whenever technical consensus is neutral.</p>",
                4,
            ),
        ]
        for uname, subj, itype, desc, st, resp, days_ago in ticket_specs:
            t = SupportTicket.objects.create(
                user=users_by_name[uname],
                subject=subj,
                issue_type=itype,
                description=desc,
                status=st,
                admin_response=resp,
            )
            ts = now - timedelta(days=days_ago, hours=2)
            SupportTicket.objects.filter(pk=t.pk).update(created_at=ts, last_updated=ts)

        # 7. Restore core demo newsletter subscribers
        for email in DEMO_NEWSLETTER_EMAILS:
            NewsletterSubscriber.objects.update_or_create(
                email=email,
                defaults={"is_active": True},
            )

        # 8. Seed fallback Economic Calendar ONLY if DB currently has no events
        if seed_calendar_fallback and not EconomicCalendar.objects.exists():
            events = []
            sample_events = [
                ("Core PCE Price Index m/m", "USD", "High", "0.3%", "0.2%", 6),
                ("ECB Interest Rate Decision", "EUR", "High", "2.75%", "3.00%", 18),
                ("UK CPI y/y", "GBP", "High", "2.4%", "2.6%", 30),
                ("US Initial Jobless Claims", "USD", "Medium", "218K", "214K", 42),
                ("BOJ Core CPI y/y", "JPY", "Medium", "1.9%", "1.8%", 54),
                ("Australian Employment Change", "AUD", "Low", "24.5K", "31.2K", 66),
            ]
            for title, cur, impact, fcst, prev, hours_ahead in sample_events:
                dt = now + timedelta(hours=hours_ahead)
                events.append(
                    {
                        "title": title,
                        "country": cur,
                        "currency": cur,
                        "impact": impact,
                        "forecast": fcst,
                        "previous": prev,
                        "actual": "",
                        "utc_timestamp": int(dt.timestamp()),
                        "utc_datetime": dt.strftime("%Y-%m-%d %H:%M:%S"),
                    }
                )
            EconomicCalendar.objects.create(
                id=1,
                data={
                    "count": len(events),
                    "timezone_info": "All times are in UTC",
                    "last_updated": now.strftime("%Y-%m-%d %H:%M:%S"),
                    "events": events,
                },
            )

        # 9. Record reset timestamp
        state, _ = DemoSandboxState.objects.get_or_create(pk=1, defaults={"last_reset_at": now})
        state.last_reset_at = now
        state.reset_count += 1
        state.save(update_fields=["last_reset_at", "reset_count"])

    interval_sec = get_reset_interval_minutes() * 60
    next_reset = (now + timedelta(seconds=interval_sec)).isoformat()
    safe_cache_delete(CACHE_KEY_NEXT_RESET)
    safe_cache_set(CACHE_KEY_NEXT_RESET, next_reset, timeout=interval_sec)

    return {
        "status": "reset",
        "reset_at": now.isoformat(),
        "next_reset_at": next_reset,
        "reset_count": state.reset_count,
        "seeded_users": len(demo_specs),
        "seeded_predictions": len(signal_specs),
        "seeded_payments": len(payment_specs),
        "seeded_tickets": len(ticket_specs),
    }


def ensure_demo_fresh() -> bool:
    """Just-in-time hourly auto-reset guard with cache fast-path and atomic DB locking."""
    if not is_sandbox_enabled():
        return False

    cached_next = safe_cache_get(CACHE_KEY_NEXT_RESET)
    if cached_next:
        try:
            from datetime import datetime

            if datetime.fromisoformat(cached_next) > timezone.now():
                return False
        except Exception:
            pass

    now = timezone.now()
    interval = timedelta(minutes=get_reset_interval_minutes())

    try:
        with transaction.atomic():
            qs = DemoSandboxState.objects.filter(pk=1)
            if connection.vendor == "postgresql":
                state = qs.select_for_update(skip_locked=True).first()
                if state is None:
                    # Either another worker holds the lock OR state row doesn't exist yet
                    if DemoSandboxState.objects.filter(pk=1).exists():
                        return False
                    state = DemoSandboxState.objects.create(pk=1, last_reset_at=now)
                    next_iso = (now + interval).isoformat()
                    safe_cache_set(CACHE_KEY_NEXT_RESET, next_iso, timeout=int(interval.total_seconds()))
                    return False
            else:
                state, created = DemoSandboxState.objects.select_for_update().get_or_create(
                    pk=1, defaults={"last_reset_at": now}
                )
                if created:
                    next_iso = (now + interval).isoformat()
                    safe_cache_set(CACHE_KEY_NEXT_RESET, next_iso, timeout=int(interval.total_seconds()))
                    return False

            if now - state.last_reset_at < interval:
                remaining = max(30, int((state.last_reset_at + interval - now).total_seconds()))
                next_iso = (state.last_reset_at + interval).isoformat()
                safe_cache_set(CACHE_KEY_NEXT_RESET, next_iso, timeout=remaining)
                return False

            # Due for scheduled hourly reset!
            reset_demo_sandbox(seed_calendar_fallback=True)
            return True
    except Exception as exc:
        logger.warning("Demo sandbox freshness check skipped: %s", exc)
        return False
