import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AIQueueProvider } from "@/lib/ai-queue-context";
import { useAuth } from "@/lib/auth-context";
import { lazy, useLayoutEffect, useState } from "react";
import { BrowserRouter, Outlet, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { RouteView } from "@/components/route-view";
import { LandingPage } from "@/pages/landing";


const SignInPage = lazy(() => import("@/pages/sign-in").then(module => ({ default: module.SignInPage })));
const SignUpPage = lazy(() => import("@/pages/sign-up").then(module => ({ default: module.SignUpPage })));
const DashboardLayout = lazy(() => import("@/components/dashboard/dashboard-layout").then(module => ({ default: module.DashboardLayout })));
const HomePage = lazy(() => import("@/pages/home").then(module => ({ default: module.HomePage })));
const WorkspacePage = lazy(() => import("@/pages/workspace").then(module => ({ default: module.WorkspacePage })));
const ProjectsPage = lazy(() => import("@/pages/projects").then(module => ({ default: module.ProjectsPage })));
const NewProjectPage = lazy(() => import("@/pages/new-project").then(module => ({ default: module.NewProjectPage })));
const StudioPage = lazy(() => import("@/features/studio/Studio"));
const BuilderPage = lazy(() => import("@/features/builder/Builder"));
const ProjectDetailPage = lazy(() => import("@/pages/project-detail").then(module => ({ default: module.ProjectDetailPage })));
const ChatPage = lazy(() => import("@/pages/chat").then(module => ({ default: module.ChatPage })));
const SettingsPage = lazy(() => import("@/pages/settings").then(module => ({ default: module.SettingsPage })));
const ArchitectureGeneratorPage = lazy(() => import("@/pages/architecture-generator").then(module => ({ default: module.ArchitectureGeneratorPage })));
const DatabaseDesignerPage = lazy(() => import("@/pages/database-designer").then(module => ({ default: module.DatabaseDesignerPage })));
const ApiGeneratorPage = lazy(() => import("@/pages/api-generator").then(module => ({ default: module.ApiGeneratorPage })));
const SecurityCenterPage = lazy(() => import("@/pages/security-center").then(module => ({ default: module.SecurityCenterPage })));
const RepoAnalyzerPage = lazy(() => import("@/pages/repo-analyzer").then(module => ({ default: module.RepoAnalyzerPage })));
const DocumentationGeneratorPage = lazy(() => import("@/pages/documentation-generator").then(module => ({ default: module.DocumentationGeneratorPage })));
const DeploymentGeneratorPage = lazy(() => import("@/pages/deployment-generator").then(module => ({ default: module.DeploymentGeneratorPage })));
const UiGeneratorPage = lazy(() => import("@/pages/ui-generator").then(module => ({ default: module.UiGeneratorPage })));
const SupportPage = lazy(() => import("@/pages/support").then(module => ({ default: module.SupportPage })));
const ToolLandingPage = lazy(() => import("@/pages/seo-landing/seo-landing-page").then(module => ({ default: module.ToolLandingPage })));
const NotFoundPage = lazy(() => import("@/pages/not-found").then(module => ({ default: module.NotFoundPage })));
const AdminGuard = lazy(() => import("@/components/admin/AdminGuard").then(module => ({ default: module.AdminGuard })));
const AdminLayout = lazy(() => import("@/components/admin/AdminLayout").then(module => ({ default: module.AdminLayout })));
const AdminDashboardPage = lazy(() => import("@/pages/admin/dashboard").then(module => ({ default: module.AdminDashboardPage })));
const AdminUsersPage = lazy(() => import("@/pages/admin/users").then(module => ({ default: module.AdminUsersPage })));
const AdminUserDetailsPage = lazy(() => import("@/pages/admin/user-details").then(module => ({ default: module.AdminUserDetailsPage })));
const AdminTicketsPage = lazy(() => import("@/pages/admin/tickets").then(module => ({ default: module.AdminTicketsPage })));
const AdminAnalyticsPage = lazy(() => import("@/pages/admin/analytics").then(module => ({ default: module.AdminAnalyticsPage })));
const AdminProjectsPage = lazy(() => import("@/pages/admin/projects").then(module => ({ default: module.AdminProjectsPage })));
const AdminAiOperationsPage = lazy(() => import("@/pages/admin/ai").then(module => ({ default: module.AdminAiOperationsPage })));
const AdminSystemMonitoringPage = lazy(() => import("@/pages/admin/system").then(module => ({ default: module.AdminSystemMonitoringPage })));
const AdminSecurityPage = lazy(() => import("@/pages/admin/security").then(module => ({ default: module.AdminSecurityPage })));
const AdminNotificationsPage = lazy(() => import("@/pages/admin/notifications").then(module => ({ default: module.AdminNotificationsPage })));
const AdminFeedbackPage = lazy(() => import("@/pages/admin/feedback").then(module => ({ default: module.AdminFeedbackPage })));
const AdminAuditLogsPage = lazy(() => import("@/pages/admin/audit").then(module => ({ default: module.AdminAuditLogsPage })));
const AdminSettingsPage = lazy(() => import("@/pages/admin/settings").then(module => ({ default: module.AdminSettingsPage })));

function RestorePagePosition() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start", behavior: "instant" });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname, hash]);
  return null;
}

function AccountProviders() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <AIQueueProvider>
        <Outlet />
      </AIQueueProvider>
    </QueryClientProvider>
  );
}

function AccountRoutes() {
  const { user } = useAuth();
  return <AccountProviders key={user?.id ?? "signed-out"} />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteView shell>
      <RestorePagePosition />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        
        {/* SEO Public Landing Pages */}
        <Route path="/ai-project-generator" element={<ToolLandingPage toolKey="ai-project-generator" />} />
        <Route path="/ai-api-generator" element={<ToolLandingPage toolKey="ai-api-generator" />} />
        <Route path="/ai-database-generator" element={<ToolLandingPage toolKey="ai-database-generator" />} />
        <Route path="/ai-documentation-generator" element={<ToolLandingPage toolKey="ai-documentation-generator" />} />
        <Route path="/ai-architecture-generator" element={<ToolLandingPage toolKey="ai-architecture-generator" />} />
        <Route path="/database-designer" element={<ToolLandingPage toolKey="database-designer" />} />
        <Route path="/knowledge-graph" element={<ToolLandingPage toolKey="knowledge-graph" />} />
        <Route path="/ai-developer-tools" element={<ToolLandingPage toolKey="ai-developer-tools" />} />
        <Route path="/404" element={<NotFoundPage />} />

        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />

        <Route element={<AccountRoutes />}>
          <Route path="/app" element={<DashboardLayout />}>
            <Route index element={<HomePage />} />
            <Route path="workspace" element={<WorkspacePage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="tests" element={<Navigate replace to="/app/code?tab=Test%20%26%20Verify" />} />
            <Route path="code/:id?" element={<StudioPage />} />
            <Route path="projects/new" element={<NewProjectPage />} />
            <Route path="projects/:id" element={<ProjectDetailPage />} />
            <Route path="projects/:id/build" element={<BuilderPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="architecture" element={<ArchitectureGeneratorPage />} />
            <Route path="database" element={<DatabaseDesignerPage />} />
            <Route path="api-generator" element={<ApiGeneratorPage />} />
            <Route path="security" element={<SecurityCenterPage />} />
            <Route path="repo" element={<RepoAnalyzerPage />} />
            <Route path="documentation" element={<DocumentationGeneratorPage />} />
            <Route path="deployment" element={<DeploymentGeneratorPage />} />
            <Route path="ui-generator" element={<UiGeneratorPage />} />
            <Route path="support" element={<SupportPage />} />
          </Route>

          {/* Operational Control Center (Admin Panel) Routes */}
          <Route
            path="/admin"
            element={
              <AdminGuard>
                <AdminLayout />
              </AdminGuard>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="users/:id" element={<AdminUserDetailsPage />} />
            <Route path="tickets" element={<AdminTicketsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="projects" element={<AdminProjectsPage />} />
            <Route path="ai" element={<AdminAiOperationsPage />} />
            <Route path="system" element={<AdminSystemMonitoringPage />} />
            <Route path="security" element={<AdminSecurityPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="feedback" element={<AdminFeedbackPage />} />
            <Route path="audit" element={<AdminAuditLogsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </RouteView>
    </BrowserRouter>
  );
}
