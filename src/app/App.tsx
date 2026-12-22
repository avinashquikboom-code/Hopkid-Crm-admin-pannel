import { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { PageLoading } from '@/shared/components/PageLoading';
import { ToastProvider } from '@/shared/context/ToastContext';
import { AppLayout } from './layout/AppLayout';
import { RequireAuth } from './RequireAuth';
import { PosPage, SHELL_ROUTES } from './routes';

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/user/userlogin" element={<LoginPage />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Full-screen billing workspace, outside the sidebar shell */}
              <Route path="/POS/Pos1" element={<RequireAuth><PosPage /></RequireAuth>} />

              <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
                {SHELL_ROUTES.map(({ path, element }) => (
                  <Route key={path} path={path} element={element} />
                ))}
                <Route path="*" element={<Navigate to="/Dashboard/Index" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
