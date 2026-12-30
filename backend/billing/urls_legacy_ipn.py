"""Legacy v1 IPN webhook route alias."""

from django.urls import path

from billing.views import NowPaymentsIPNView

urlpatterns = [
    path("", NowPaymentsIPNView.as_view(), name="legacy-nowpayments-ipn"),
]
