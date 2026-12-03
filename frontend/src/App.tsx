import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AppLayout } from './components/layout/AppLayout';

const LoginPage = lazy(() =>
  import('./features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const TicketListPage = lazy(() =>
  import('./features/tickets/TicketListPage').then((m) => ({ default: m.TicketListPage })),
);
const TicketDetailPage = lazy(() =>
  import('./features/tickets/TicketDetailPage').then((m) => ({ default: m.TicketDetailPage })),
);
const EmployeeListPage = lazy(() =>
  import('./features/employees/EmployeeListPage').then((m) => ({ default: m.EmployeeListPage })),
);
const DepartmentListPage = lazy(() =>
  import('./features/departments/DepartmentListPage').then((m) => ({
    default: m.DepartmentListPage,
  })),
);
const ApprovalListPage = lazy(() =>
  import('./features/approvals/ApprovalListPage').then((m) => ({ default: m.ApprovalListPage })),
);
const AnnouncementListPage = lazy(() =>
  import('./features/announcements/AnnouncementListPage').then((m) => ({
    default: m.AnnouncementListPage,
  })),
);
const KBPage = lazy(() =>
  import('./features/knowledge-base/KBPage').then((m) => ({ default: m.KBPage })),
);
const SLAManagementPage = lazy(() =>
  import('./features/sla/SLAManagementPage').then((m) => ({ default: m.SLAManagementPage })),
);
const AnalyticsPage = lazy(() =>
  import('./features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const AuditLogPage = lazy(() =>
  import('./features/audit/AuditLogPage').then((m) => ({ default: m.AuditLogPage })),
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AssetListPage = lazy(() =>
  import('./features/assets/AssetListPage').then((m) => ({ default: m.AssetListPage })),
);
const ChangeRequestListPage = lazy(() =>
  import('./features/change-requests/ChangeRequestListPage').then((m) => ({
    default: m.ChangeRequestListPage,
  })),
);
const ProblemListPage = lazy(() =>
  import('./features/problems/ProblemListPage').then((m) => ({ default: m.ProblemListPage })),
);
const SurveyListPage = lazy(() =>
  import('./features/surveys/SurveyListPage').then((m) => ({ default: m.SurveyListPage })),
);
const TimeTrackingPage = lazy(() =>
  import('./features/time-tracking/TimeTrackingPage').then((m) => ({ default: m.TimeTrackingPage })),
);
const VendorListPage = lazy(() =>
  import('./features/vendors/VendorListPage').then((m) => ({ default: m.VendorListPage })),
);
const ContractListPage = lazy(() =>
  import('./features/contracts/ContractListPage').then((m) => ({ default: m.ContractListPage })),
);
const OnCallPage = lazy(() =>
  import('./features/on-call/OnCallPage').then((m) => ({ default: m.OnCallPage })),
);
const ServiceCatalogPage = lazy(() =>
  import('./features/service-catalog/ServiceCatalogPage').then((m) => ({
    default: m.ServiceCatalogPage,
  })),
);
const CustomFieldsPage = lazy(() =>
  import('./features/custom-fields/CustomFieldsPage').then((m) => ({ default: m.CustomFieldsPage })),
);
const EmailTemplatesPage = lazy(() =>
  import('./features/email-templates/EmailTemplatesPage').then((m) => ({
    default: m.EmailTemplatesPage,
  })),
);

const RouteFallback: React.FC = () => (
  <div className="p-12 text-center text-xs text-text-tertiary">Loading view...</div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="p-12 text-center text-xs text-text-tertiary">Loading TicketPro...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <AppLayout>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </AppLayout>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                <Route path="/tickets" element={<ProtectedRoute><TicketListPage /></ProtectedRoute>} />
                <Route path="/my-tickets" element={<ProtectedRoute><TicketListPage /></ProtectedRoute>} />
                <Route path="/tickets/:id" element={<ProtectedRoute><TicketDetailPage /></ProtectedRoute>} />

                <Route path="/employees" element={<ProtectedRoute><EmployeeListPage /></ProtectedRoute>} />
                <Route path="/departments" element={<ProtectedRoute><DepartmentListPage /></ProtectedRoute>} />
                <Route path="/roles" element={<ProtectedRoute><EmployeeListPage /></ProtectedRoute>} />

                <Route path="/assets" element={<ProtectedRoute><AssetListPage /></ProtectedRoute>} />
                <Route path="/change-requests" element={<ProtectedRoute><ChangeRequestListPage /></ProtectedRoute>} />
                <Route path="/problems" element={<ProtectedRoute><ProblemListPage /></ProtectedRoute>} />
                <Route path="/surveys" element={<ProtectedRoute><SurveyListPage /></ProtectedRoute>} />
                <Route path="/time-tracking" element={<ProtectedRoute><TimeTrackingPage /></ProtectedRoute>} />
                <Route path="/vendors" element={<ProtectedRoute><VendorListPage /></ProtectedRoute>} />
                <Route path="/contracts" element={<ProtectedRoute><ContractListPage /></ProtectedRoute>} />
                <Route path="/on-call" element={<ProtectedRoute><OnCallPage /></ProtectedRoute>} />
                <Route path="/service-catalog" element={<ProtectedRoute><ServiceCatalogPage /></ProtectedRoute>} />
                <Route path="/custom-fields" element={<ProtectedRoute><CustomFieldsPage /></ProtectedRoute>} />
                <Route path="/email-templates" element={<ProtectedRoute><EmailTemplatesPage /></ProtectedRoute>} />

                <Route path="/approvals" element={<ProtectedRoute><ApprovalListPage /></ProtectedRoute>} />
                <Route path="/announcements" element={<ProtectedRoute><AnnouncementListPage /></ProtectedRoute>} />
                <Route path="/knowledge-base" element={<ProtectedRoute><KBPage /></ProtectedRoute>} />
                <Route path="/knowledge-base/:slug" element={<ProtectedRoute><KBPage /></ProtectedRoute>} />
                <Route path="/sla" element={<ProtectedRoute><SLAManagementPage /></ProtectedRoute>} />
                <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
                <Route path="/audit" element={<ProtectedRoute><AuditLogPage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                <Route path="/integrations" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
};
