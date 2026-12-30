"""Billing URLs under /api/v1/billing/."""

from django.urls import path

from billing.views import (
    AdminBillingConfigUpdateView,
    AdminDepositReviewView,
    AdminManualCreditView,
    AdminPaymentListView,
    AdminRunSubscriptionCheckView,
    CronCheckSubscriptionsView,
    ManualDepositCreateView,
    NowPaymentsDepositCreateView,
    NowPaymentsIPNView,
    PaymentHistoryListView,
    PublicBillingConfigView,
    SubscribePremiumView,
)

urlpatterns = [
    path("config/", PublicBillingConfigView.as_view(), name="billing-config"),
    path("payments/", PaymentHistoryListView.as_view(), name="billing-payments"),
    path("subscribe/", SubscribePremiumView.as_view(), name="billing-subscribe"),
    path("deposits/manual/", ManualDepositCreateView.as_view(), name="billing-deposit-manual"),
    path("deposits/nowpayments/", NowPaymentsDepositCreateView.as_view(), name="billing-deposit-nowpayments"),
    path("deposits/nowpayments/ipn/", NowPaymentsIPNView.as_view(), name="billing-nowpayments-ipn"),
    # Admin
    path("admin/payments/", AdminPaymentListView.as_view(), name="admin-payments-list"),
    path("admin/payments/credit/", AdminManualCreditView.as_view(), name="admin-payment-credit"),
    path("admin/payments/<int:payment_id>/review/", AdminDepositReviewView.as_view(), name="admin-payment-review"),
    path("admin/config/", AdminBillingConfigUpdateView.as_view(), name="admin-billing-config"),
    path("admin/check-subscriptions/", AdminRunSubscriptionCheckView.as_view(), name="admin-check-subscriptions"),
    # Cron
    path("internal/cron/check-subscriptions/", CronCheckSubscriptionsView.as_view(), name="cron-check-subscriptions"),
]
