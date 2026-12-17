import { useCallback, useEffect, useState } from 'react'
import { SkeletonSection } from '../../components/Skeleton'
import { useToast } from '../../components/ToastContext'
import { ApiError, apiRequest } from '../../lib/api/client'
import type { NotificationItem } from '../../lib/api/types'
import { useAuth } from '../../lib/auth/AuthContext'
import { formatDateTime } from '../../lib/labels'

export function NotificationsPage() {
  const { refreshUnreadCount } = useAuth()
  const { pushToast } = useToast()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const suffix = unreadOnly ? '?unreadOnly=true' : ''
      const data = await apiRequest<NotificationItem[]>(`/api/notifications${suffix}`)
      setItems(data)
      void refreshUnreadCount()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar notificações.')
    } finally {
      setLoading(false)
    }
  }, [unreadOnly, refreshUnreadCount])

  useEffect(() => {
    void load()
  }, [load])

  const markRead = async (notificationId: string) => {
    try {
      await apiRequest(`/api/notifications/${notificationId}/read`, { method: 'POST' })
      pushToast('success', 'Notificação marcada como lida')
      await load()
    } catch (err) {
      pushToast('error', 'Erro ao marcar notificação', err instanceof ApiError ? err.message : undefined)
    }
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Comunicações internas</p>
        <h1>Centro de notificações</h1>
        <p className="lead">
          Avisos sobre submissão de denúncias, pedidos de esclarecimento, decisões de moderação e
          suspensões ou reactivações.
        </p>
      </header>

      <div className="row-between panel">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          <span>Mostrar apenas não lidas</span>
        </label>
        <button type="button" className="btn btn-sm" onClick={() => void load()}>
          Actualizar
        </button>
      </div>

      {loading ? (
        <SkeletonSection lines={5} />
      ) : error ? (
        <div className="alert alert-danger row-between" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={() => void load()}>
            Tentar novamente
          </button>
        </div>
      ) : items.length === 0 ? (
        <section className="panel stack-sm">
          <h3>Sem notificações neste filtro</h3>
          <p className="muted small">Novas actualizações aparecerão aqui automaticamente.</p>
        </section>
      ) : (
        <section className="stack">
          {items.map((item) => (
            <article key={item.id} className="panel row-between">
              <div className="stack-sm">
                <div className="row">
                  <span className={`badge ${item.isRead ? '' : 'badge-warn'}`}>
                    {item.isRead ? 'Lida' : 'Não lida'}
                  </span>
                  <span className="small muted">{formatDateTime(item.createdAt)}</span>
                </div>
                <strong>{item.title}</strong>
                <p className="small muted" style={{ margin: 0 }}>
                  {item.body}
                </p>
              </div>
              {!item.isRead ? (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => void markRead(item.id)}
                >
                  Marcar como lida
                </button>
              ) : null}
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
