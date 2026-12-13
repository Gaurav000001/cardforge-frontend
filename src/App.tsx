import { Link, Navigate, Outlet, Route, Routes } from "react-router-dom";

import { useAuth } from "@/auth/auth-context";
import { GuestRoute, ProtectedRoute } from "@/auth/ProtectedRoute";
import { AppLayout } from "@/components/layout/app-layout";
import { PageHeader } from "@/components/ui/page-header";
import { DashboardPage } from "@/pages/DashboardPage";
import { AcceptInvitePage } from "@/pages/auth/AcceptInvitePage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { CardsPage } from "@/pages/cards/CardsPage";
import { MembershipTypesPage } from "@/pages/membership-types/MembershipTypesPage";
import { MembershipsPage } from "@/pages/memberships/MembershipsPage";
import { OrganizationDetailPage } from "@/pages/organizations/OrganizationDetailPage";
import { OrganizationsPage } from "@/pages/organizations/OrganizationsPage";
import { PeoplePage } from "@/pages/people/PeoplePage";
import { PersonDetailPage } from "@/pages/people/PersonDetailPage";
import { SettingsPage } from "@/pages/settings/SettingsPage";
import { TeamPage } from "@/pages/team/TeamPage";
import { TemplateDetailPage } from "@/pages/templates/TemplateDetailPage";
import { TemplateVersionPage } from "@/pages/templates/TemplateVersionPage";
import { TemplatesPage } from "@/pages/templates/TemplatesPage";

function RequireManage() {
  const { session } = useAuth();
  const role = session?.user.role;

  if (role !== "owner" && role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
        404
      </p>
      <PageHeader
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        className="mt-2 justify-center text-center"
      />
      <Link
        to="/"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
      >
        Back to overview
      </Link>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route
            path="organizations/:id"
            element={<OrganizationDetailPage />}
          />
          <Route path="people" element={<PeoplePage />} />
          <Route path="people/:id" element={<PersonDetailPage />} />
          <Route path="memberships" element={<MembershipsPage />} />
          <Route
            path="membership-types"
            element={<MembershipTypesPage />}
          />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="templates/:id" element={<TemplateDetailPage />} />
          <Route
            path="templates/:id/versions/:versionId"
            element={<TemplateVersionPage />}
          />
          <Route path="cards" element={<CardsPage />} />

          <Route element={<RequireManage />}>
            <Route path="team" element={<TeamPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
