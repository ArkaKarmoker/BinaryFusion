"""Account, Dashboard, and Admin User URLs under /api/v1/accounts/."""

from django.urls import path

from accounts.views import (
    AdminNewsletterDetailView,
    AdminNewsletterListView,
    AdminOverviewView,
    AdminResetDemoSandboxView,
    AdminUserDetailView,
    AdminUserListView,
    ChangePasswordView,
    CronResetDemoSandboxView,
    DashboardStatsView,
    MeView,
    NewsletterSubscribeView,
    PreferencesUpdateView,
    ProfileUpdateView,
)

urlpatterns = [
    path("me/", MeView.as_view(), name="account-me"),
    path("profile/", ProfileUpdateView.as_view(), name="account-profile-update"),
    path("preferences/", PreferencesUpdateView.as_view(), name="account-preferences"),
    path("change-password/", ChangePasswordView.as_view(), name="account-change-password"),
    path("dashboard-stats/", DashboardStatsView.as_view(), name="account-dashboard-stats"),
    path("newsletter/", NewsletterSubscribeView.as_view(), name="account-newsletter"),
    # Admin Operations endpoints
    path("admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("admin/users/", AdminUserListView.as_view(), name="admin-users-list"),
    path("admin/users/<int:pk>/", AdminUserDetailView.as_view(), name="admin-users-detail"),
    path("admin/newsletter/", AdminNewsletterListView.as_view(), name="admin-newsletter-list"),
    path("admin/newsletter/<int:pk>/", AdminNewsletterDetailView.as_view(), name="admin-newsletter-detail"),
    path("admin/reset-demo/", AdminResetDemoSandboxView.as_view(), name="admin-reset-demo"),
    path("internal/cron/reset-demo/", CronResetDemoSandboxView.as_view(), name="cron-reset-demo"),
]
