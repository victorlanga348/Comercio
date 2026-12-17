import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { apiRequest, registerApiHandlers } from '../api/client'
import type { MaintenanceStatus, NotificationItem, SessionUser } from '../api/types'

interface AuthContextValue {
  user: SessionUser | null
  loadingSession: boolean
  maintenance: MaintenanceStatus
  unreadNotifications: number
  isAdmin: boolean
  isStaff: boolean
  hasRole: (role: string) => boolean
  refreshSession: () => Promise<SessionUser | null>
  refreshMaintenance: () => Promise<MaintenanceStatus>
  refreshUnreadCount: () => Promise<void>
  logout: () => Promise<void>
  setSessionUser: (user: SessionUser | null) => void
}

const DEFAULT_MAINTENANCE: MaintenanceStatus = {
  enabled: false,
  message: null,
  estimatedEndAt: null,
  updatedAt: null,
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [maintenance, setMaintenance] = useState<MaintenanceStatus>(DEFAULT_MAINTENANCE)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  const refreshMaintenance = useCallback(async () => {
    try {
      const status = await apiRequest<MaintenanceStatus>('/api/system/maintenance')
      setMaintenance(status)
      return status
    } catch {
      return DEFAULT_MAINTENANCE
    }
  }, [])

  const refreshUnreadCount = useCallback(async () => {
    try {
      const items = await apiRequest<NotificationItem[]>('/api/notifications?unreadOnly=true')
      setUnreadNotifications(items.length)
    } catch {
      setUnreadNotifications(0)
    }
  }, [])

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: SessionUser }>('/api/auth/me')
      setUser(data.user)
      void refreshUnreadCount()
      return data.user
    } catch {
      setUser(null)
      setUnreadNotifications(0)
      return null
    } finally {
      setLoadingSession(false)
    }
  }, [refreshUnreadCount])

  useEffect(() => {
    registerApiHandlers({
      onUnauthorized: () => {
        setUser(null)
        setUnreadNotifications(0)
      },
      onMaintenance: (payload) => {
        setMaintenance((prev) => ({
          enabled: true,
          message: payload.message,
          estimatedEndAt: payload.estimatedEndAt,
          updatedAt: prev.updatedAt,
        }))
      },
    })
    void refreshMaintenance()
    void refreshSession()
  }, [refreshMaintenance, refreshSession])

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
      setUnreadNotifications(0)
    }
  }, [])

  const hasRole = useCallback(
    (role: string) => Boolean(user?.roles?.includes(role)),
    [user],
  )

  const isAdmin = hasRole('ADMIN')
  const isStaff = isAdmin || hasRole('MODERATOR')

  return (
    <AuthContext.Provider
      value={{
        user,
        loadingSession,
        maintenance,
        unreadNotifications,
        isAdmin,
        isStaff,
        hasRole,
        refreshSession,
        refreshMaintenance,
        refreshUnreadCount,
        logout,
        setSessionUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser utilizado dentro de AuthProvider.')
  return ctx
}
