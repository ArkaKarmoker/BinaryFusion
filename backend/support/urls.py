"""Support URLs under /api/v1/support/."""

from django.urls import path

from support.views import (
    AdminSupportTicketListView,
    AdminSupportTicketUpdateView,
    SupportTicketListCreateView,
)

urlpatterns = [
    path("tickets/", SupportTicketListCreateView.as_view(), name="support-tickets"),
    path("admin/tickets/", AdminSupportTicketListView.as_view(), name="admin-support-tickets"),
    path("admin/tickets/<int:pk>/", AdminSupportTicketUpdateView.as_view(), name="admin-support-ticket-detail"),
]
