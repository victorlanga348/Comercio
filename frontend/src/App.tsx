import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { MaintenanceGate } from './components/MaintenanceGate'
import { SkeletonSection } from './components/Skeleton'
import { ToastProvider } from './components/ToastContext'
import { AdminDashboardPage } from './features/admin/AdminDashboardPage'
import { LoginPage, RegisterPage } from './features/public/AuthPages'
import { OfferDetailPage } from './features/public/OfferDetailPage'
import { SearchPage } from './features/public/SearchPage'
import { SupplierProfilePage } from './features/public/SupplierProfilePage'
import { MyReportsPage } from './features/reports/MyReportsPage'
import { NotificationsPage } from './features/reports/NotificationsPage'
import { SupplierWorkspacePage } from './features/supplier/SupplierWorkspacePage'
import { AuthProvider, useAuth } from './lib/auth/AuthContext'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loadingSession } = useAuth()
  const location = useLocation()
  if (loadingSession) return <SkeletonSection lines={4} />
  if (!user) {
    const target = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/entrar?redirect=${target}`} replace />
  }
  return <>{children}</>
}

function RequireStaff({ children }: { children: ReactNode }) {
  const { user, isStaff, loadingSession } = useAuth()
  const location = useLocation()
  if (loadingSession) return <SkeletonSection lines={4} />
  if (!user) {
    const target = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/entrar?redirect=${target}`} replace />
  }
  if (!isStaff) {
    return (
      <section className="panel stack-sm" role="alert">
        <h2>Acesso restrito</h2>
        <p className="muted">Esta área destina-se apenas a moderadores e administradores.</p>
        <Link to="/" className="btn btn-sm btn-primary">
          Voltar ao início
        </Link>
      </section>
    )
  }
  return <>{children}</>
}

function NotFoundPage() {
  return (
    <section className="panel stack-sm">
      <h1>Página não encontrada</h1>
      <p className="muted">O endereço solicitado não existe neste directório.</p>
      <Link to="/" className="btn btn-sm btn-primary">
        Voltar à pesquisa pública
      </Link>
    </section>
  )
}

export function AppRoutes() {
  return (
    <AppLayout>
      <MaintenanceGate>
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route path="/fornecedores/:supplierId" element={<SupplierProfilePage />} />
          <Route path="/ofertas/:offerId" element={<OfferDetailPage />} />
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/registar" element={<RegisterPage />} />

          <Route
            path="/fornecedor"
            element={
              <RequireAuth>
                <SupplierWorkspacePage />
              </RequireAuth>
            }
          />
          <Route
            path="/denuncias"
            element={
              <RequireAuth>
                <MyReportsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/notificacoes"
            element={
              <RequireAuth>
                <NotificationsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireStaff>
                <AdminDashboardPage />
              </RequireStaff>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MaintenanceGate>
    </AppLayout>
  )
}

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
