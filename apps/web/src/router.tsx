import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { GitBranch } from "lucide-react";
import { LandingPage } from "@/pages/landing";
import { SignInPage } from "@/pages/sign-in";
import { SignUpPage } from "@/pages/sign-up";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { HomePage } from "@/pages/home";
import { WorkspacePage } from "@/pages/workspace";
import { ProjectsPage } from "@/pages/projects";
import { NewProjectPage } from "@/pages/new-project";
import { ProjectDetailPage } from "@/pages/project-detail";
import { ChatPage } from "@/pages/chat";
import { SettingsPage } from "@/pages/settings";
import { ArchitectureGeneratorPage } from "@/pages/architecture-generator";
import { DatabaseDesignerPage } from "@/pages/database-designer";
import { ApiGeneratorPage } from "@/pages/api-generator";
import { SecurityCenterPage } from "@/pages/security-center";
import { RepoAnalyzerPage } from "@/pages/repo-analyzer";
import { DocumentationGeneratorPage } from "@/pages/documentation-generator";
import { DeploymentGeneratorPage } from "@/pages/deployment-generator";
import { SupportPage } from "@/pages/support";
import { GeneratorPlaceholder } from "@/pages/generator-placeholder";

import { ToolLandingPage } from "@/pages/seo-landing/seo-landing-page";
import { NotFoundPage } from "@/pages/not-found";

// Admin Imports
import { AdminGuard } from "@/components/admin/AdminGuard";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminDashboardPage } from "@/pages/admin/dashboard";
import { AdminUsersPage } from "@/pages/admin/users";
import { AdminUserDetailsPage } from "@/pages/admin/user-details";
import { AdminTicketsPage } from "@/pages/admin/tickets";
import { AdminAnalyticsPage } from "@/pages/admin/analytics";
import { AdminProjectsPage } from "@/pages/admin/projects";
import { AdminAiOperationsPage } from "@/pages/admin/ai";
import { AdminSystemMonitoringPage } from "@/pages/admin/system";
import { AdminSecurityPage } from "@/pages/admin/security";
import { AdminNotificationsPage } from "@/pages/admin/notifications";
import { AdminFeedbackPage } from "@/pages/admin/feedback";
import { AdminAuditLogsPage } from "@/pages/admin/audit";
import { AdminSettingsPage } from "@/pages/admin/settings";

export function AppRouter() {
  return (
    <BrowserRouter>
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

        <Route path="/app" element={<DashboardLayout />}>
          <Route index element={<HomePage />} />
          <Route path="workspace" element={<WorkspacePage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/new" element={<NewProjectPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="architecture" element={<ArchitectureGeneratorPage />} />
          <Route path="database" element={<DatabaseDesignerPage />} />
          <Route path="api-generator" element={<ApiGeneratorPage />} />
          <Route path="security" element={<SecurityCenterPage />} />
          <Route path="repo" element={<RepoAnalyzerPage />} />
          <Route path="documentation" element={<DocumentationGeneratorPage />} />
          <Route path="deployment" element={<DeploymentGeneratorPage />} />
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

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
