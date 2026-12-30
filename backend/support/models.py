"""Support ticket model with sanitized HTML content."""

import uuid

from django.contrib.auth import get_user_model
from django.db import models

User = get_user_model()


def generate_ticket_number() -> str:
    return f"TKT-{uuid.uuid4().hex[:8].upper()}"


class SupportTicket(models.Model):
    ISSUE_BILLING = "billing"
    ISSUE_TECHNICAL = "technical"
    ISSUE_GENERAL = "general"
    ISSUE_TYPE_CHOICES = [
        (ISSUE_BILLING, "Billing & Payments"),
        (ISSUE_TECHNICAL, "Technical Issue"),
        (ISSUE_GENERAL, "General Inquiry"),
    ]

    STATUS_OPEN = "open"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_RESOLVED = "resolved"
    STATUS_CLOSED = "closed"
    STATUS_CHOICES = [
        (STATUS_OPEN, "Open"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_RESOLVED, "Resolved"),
        (STATUS_CLOSED, "Closed"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="support_tickets")
    ticket_number = models.CharField(
        max_length=24,
        unique=True,
        default=generate_ticket_number,
        editable=False,
        db_index=True,
    )
    subject = models.CharField(max_length=180, default="Support Request")
    issue_type = models.CharField(max_length=20, choices=ISSUE_TYPE_CHOICES, db_index=True)
    description = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_OPEN, db_index=True)
    admin_response = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    last_updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"], name="idx_tkt_user_created"),
            models.Index(fields=["status", "-created_at"], name="idx_tkt_status_created"),
        ]

    def __str__(self) -> str:
        return f"{self.ticket_number} ({self.user.username} - {self.status})"
