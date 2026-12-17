import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth/AuthContext'
import { formatDateTime } from '../lib/labels'

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { maintenance, isAdmin, loadingSession, refreshMaintenance } = useAuth()
  const location = useLocation()

  const allowLoginDuringMaintenance = location.pathname === '/entrar'

  if (!loadingSession && maintenance.enabled && !isAdmin && !allowLoginDuringMaintenance) {
    return (
      <main className="app-main" id="conteudo-principal">
        <section className="panel stack" aria-labelledby="maintenance-title">
          <p className="eyebrow">Manutenção programada</p>
          <h1 id="maintenance-title">Plataforma temporariamente indisponível</h1>
          <p className="lead">
            {maintenance.message ||
              'Estamos a realizar uma intervenção técnica para melhorar o Directório Nacional.'}
          </p>
          {maintenance.estimatedEndAt ? (
            <div className="alert alert-info">
              <strong>Previsão de retoma:</strong> {formatDateTime(maintenance.estimatedEndAt)}
            </div>
          ) : (
            <p className="muted small">Sem previsão horária confirmada de momento.</p>
          )}
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => void refreshMaintenance()}>
              Verificar disponibilidade
            </button>
            <Link to="/entrar" className="btn">
              Acesso administrativo
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <>
      {maintenance.enabled && isAdmin ? (
        <div className="maintenance-banner" role="status">
          <strong>Modo de manutenção activo</strong> — apenas administradores têm acesso operacional.{' '}
          <Link to="/admin">Gerir manutenção</Link>
        </div>
      ) : null}
      {children}
    </>
  )
}
