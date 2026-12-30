"""User & Admin support ticket views."""

from django.db.models import Q
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response

from accounts.demo_sandbox import (
    ALL_DEMO_USERNAMES,
    DEMO_MAX_OPEN_TICKETS_PER_USER,
    is_demo_account,
)
from accounts.permissions import IsAdminUserRole
from support.models import SupportTicket
from support.serializers import AdminSupportTicketUpdateSerializer, SupportTicketSerializer


class SupportTicketListCreateView(generics.ListCreateAPIView):
    serializer_class = SupportTicketSerializer
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "support_ticket"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return SupportTicket.objects.none()
        qs = SupportTicket.objects.filter(user=self.request.user).select_related("user")
        status_filter = self.request.query_params.get("status", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_create(self, serializer):
        if (
            is_demo_account(self.request.user)
            and SupportTicket.objects.filter(user=self.request.user).count() >= DEMO_MAX_OPEN_TICKETS_PER_USER
        ):
            raise serializers.ValidationError(
                {"detail": "Demo Sandbox: Ticket limit reached for this session. Sandbox resets hourly."}
            )
        serializer.save(user=self.request.user)


class AdminSupportTicketListView(generics.ListAPIView):
    permission_classes = [IsAdminUserRole]
    serializer_class = SupportTicketSerializer

    def get_queryset(self):
        qs = SupportTicket.objects.select_related("user").order_by("-created_at")
        status_filter = self.request.query_params.get("status", "").strip()
        issue_type = self.request.query_params.get("issue_type", "").strip()
        search = self.request.query_params.get("search", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if issue_type:
            qs = qs.filter(issue_type=issue_type)
        if search:
            qs = qs.filter(
                Q(ticket_number__icontains=search)
                | Q(subject__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
            )
        return qs


class AdminSupportTicketUpdateView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminUserRole]
    queryset = SupportTicket.objects.select_related("user")

    def get_serializer_class(self):
        if self.request.method in ("PATCH", "PUT"):
            return AdminSupportTicketUpdateSerializer
        return SupportTicketSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if (
            is_demo_account(request.user)
            and instance.user.username.lower() in ALL_DEMO_USERNAMES
            and SupportTicket.objects.filter(user__username__in=ALL_DEMO_USERNAMES).count() <= 5
        ):
            return Response(
                {"detail": "Demo Sandbox: Core demo support tickets are protected from deletion."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)
