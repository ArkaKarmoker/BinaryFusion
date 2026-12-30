"""Support ticket serializers with nh3 HTML sanitization."""

from rest_framework import serializers

from billing.services import sanitize_html
from support.models import SupportTicket


class SupportTicketSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = SupportTicket
        fields = [
            "id",
            "ticket_number",
            "user",
            "username",
            "user_email",
            "subject",
            "issue_type",
            "description",
            "status",
            "admin_response",
            "created_at",
            "last_updated",
        ]
        read_only_fields = [
            "id",
            "ticket_number",
            "user",
            "username",
            "user_email",
            "status",
            "admin_response",
            "created_at",
            "last_updated",
        ]

    def validate_description(self, value: str) -> str:
        cleaned = sanitize_html(value).strip()
        if not cleaned:
            raise serializers.ValidationError("Description cannot be empty.")
        return cleaned


class AdminSupportTicketUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportTicket
        fields = ["status", "admin_response"]

    def validate_admin_response(self, value: str) -> str:
        return sanitize_html(value)
