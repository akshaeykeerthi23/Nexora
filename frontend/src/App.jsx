import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { EmailProvider } from './context/EmailContext';
import { AIProvider } from './context/AIContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ScheduledEmailsPage = lazy(() => import('./pages/ScheduledEmailsPage'));
const AIAssistantPage = lazy(() => import('./pages/AIAssistantPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AuthErrorPage = lazy(() => import('./pages/AuthErrorPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function GlassLoadingSplash({ label = 'Loading Nexora Mail...' }) {
  return (
    <div className="nexora-ambient-bg h-screen w-screen flex flex-col items-center justify-center gap-3.5">
      <div className="w-14 h-14 rounded-2xl glass-panel flex items-center justify-center animate-pulse">
        <img src="/nexora-icon.png" alt="Nexora Mail" className="w-8 h-8 object-contain" />
      </div>
      <p className="text-xs font-medium text-[var(--text-muted)] tracking-wide">{label}</p>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <GlassLoadingSplash />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AIProvider>
            <EmailProvider>
              <BrowserRouter>
                <Suspense fallback={<GlassLoadingSplash />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/auth/error" element={<AuthErrorPage />} />

                    {/* Authenticated Workspace Routes */}
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <DashboardLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<DashboardPage />} />
                    </Route>

                    <Route
                      path="/scheduled"
                      element={
                        <ProtectedRoute>
                          <DashboardLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<ScheduledEmailsPage />} />
                    </Route>

                    <Route
                      path="/ai"
                      element={
                        <ProtectedRoute>
                          <DashboardLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<AIAssistantPage />} />
                    </Route>

                    <Route
                      path="/settings"
                      element={
                        <ProtectedRoute>
                          <DashboardLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<SettingsPage />} />
                    </Route>

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </EmailProvider>
          </AIProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
