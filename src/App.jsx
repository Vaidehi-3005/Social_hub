import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import Toast from './components/Toast';
import AdminCalendarPage from './pages/AdminCalendarPage';
import AdminClientsPage from './pages/AdminClientsPage';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminProfilePage from './pages/AdminProfilePage';
import ClientCalendarPage from './pages/ClientCalendarPage';
import ClientLoginPage from './pages/ClientLoginPage';
import ClientPortalPage from './pages/ClientPortalPage';
import SchedulePage from './pages/SchedulePage';
import { hasAdminToken } from './utils/auth';

function RequireAdminRoute({ children }) {
  if (!hasAdminToken()) {
    return <Navigate to="/socialhubamsadmin" replace />;
  }
  return children;
}

export default function App() {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Root directs visitors to the read-only Client Portal Login */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Client Read-Only Portal */}
        <Route
          path="/login"
          element={<ClientLoginPage onNotify={notify} />}
        />
        <Route
          path="/portal"
          element={<ClientPortalPage onNotify={notify} />}
        />

        {/* Standalone Admin-Only Calendar Routes */}
        <Route
          path="/clients/:id"
          element={
            <RequireAdminRoute>
              <ClientCalendarPage onNotify={notify} />
            </RequireAdminRoute>
          }
        />
        <Route
          path="/schedule/:id"
          element={
            <RequireAdminRoute>
              <SchedulePage onNotify={notify} />
            </RequireAdminRoute>
          }
        />
        <Route
          path="/scedule/:id"
          element={
            <RequireAdminRoute>
              <SchedulePage onNotify={notify} />
            </RequireAdminRoute>
          }
        />

        {/* Hidden Admin Panel Routes */}
        <Route
          path="/socialhubamsadmin"
          element={<AdminLoginPage onNotify={notify} />}
        />
        <Route element={<AdminLayout onNotify={notify} />}>
          <Route
            path="/socialhubamsadmin/calendar"
            element={<AdminCalendarPage />}
          />
          <Route
            path="/socialhubamsadmin/clients"
            element={<AdminClientsPage />}
          />
          <Route
            path="/socialhubamsadmin/clients/:id"
            element={<SchedulePage embedded onNotify={notify} />}
          />
          <Route
            path="/socialhubamsadmin/profile"
            element={<AdminProfilePage />}
          />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Toast toast={toast} />
    </BrowserRouter>
  );
}
