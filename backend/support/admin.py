"""Modern Django Unfold admin for SupportTicket."""

from django.contrib import admin
from unfold.admin import ModelAdmin

from support.models import SupportTicket


@admin.register(SupportTicket)
class SupportTicketAdmin(ModelAdmin):
    list_display = ("ticket_number", "user", "subject", "issue_type", "status", "created_at", "last_updated")
    list_filter = ("status", "issue_type", "created_at")
    search_fields = ("ticket_number", "subject", "user__username", "user__email", "description")
    readonly_fields = ("ticket_number", "created_at", "last_updated")
