import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/dashboard/Sidebar';
import TopNav from '../components/dashboard/TopNav';
import { useAuth } from '../context/AuthContext';
import { useAI } from '../context/AIContext';
import { useEmails } from '../context/EmailContext';

const AISidebar = lazy(() => import('../components/ai/AISidebar'));
const ComposeModal = lazy(() => import('../components/email/ComposeModal'));

export default function DashboardLayout() {
  const { settings } = useAuth();
  const { isAISidebarOpen } = useAI();
  const { isComposeOpen } = useEmails();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(Boolean(settings?.sidebarCollapsed));
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (settings?.sidebarCollapsed !== undefined) {
      setSidebarCollapsed(Boolean(settings.sidebarCollapsed));
    }
  }, [settings?.sidebarCollapsed]);

  return (
    <div className="nexora-ambient-bg flex h-screen w-screen overflow-hidden p-2 sm:p-3 gap-2.5 sm:gap-3">
      <Sidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileDrawerOpen}
        setMobileOpen={setMobileDrawerOpen}
      />

      <div className="flex-1 flex flex-col min-w-0 gap-2.5 sm:gap-3 overflow-hidden">
        <TopNav onOpenMobileMenu={() => setMobileDrawerOpen(true)} />
        <div className="flex-1 flex min-h-0 gap-2.5 sm:gap-3 overflow-hidden">
          <main className="flex-1 overflow-hidden relative min-w-0 glass-panel rounded-[22px]">
            <Outlet />
          </main>
          {isAISidebarOpen && (
            <Suspense fallback={null}>
              <AISidebar />
            </Suspense>
          )}
        </div>
      </div>

      {isComposeOpen && (
        <Suspense fallback={null}>
          <ComposeModal />
        </Suspense>
      )}
    </div>
  );
}
