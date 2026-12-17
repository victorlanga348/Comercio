import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FieldError } from '../../components/FieldError'
import { useToast } from '../../components/ToastContext'
import { ApiError, apiRequest } from '../../lib/api/client'
import type { SessionUser } from '../../lib/api/types'
import { useAuth } from '../../lib/auth/AuthContext'

export function safeRedirectTarget(raw: string | null): string {
  if (!raw) return '/'
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f\u007f]/.test(raw)) {
    return '/'
  }
  try {
    const base = 'http://local.invalid'
    const parsed = new URL(raw, base)
    if (parsed.origin !== base) return '/'
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return '/'
  }
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { refreshSession } = useAuth()
  const { pushToast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { email?: string; password?: string } = {}
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Indique um endereço de e-mail válido.'
    }
    if (!password) {
      nextErrors.password = 'Indique a sua palavra-passe.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSubmitting(true)
    try {
      await apiRequest<{ user: SessionUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const loadedUser = await refreshSession()
      pushToast('success', 'Sessão iniciada', loadedUser ? `Bem-vindo, ${loadedUser.fullName}` : undefined)
      navigate(safeRedirectTarget(searchParams.get('redirect')), { replace: true })
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Não foi possível iniciar sessão.'
      setErrors({ form: message })
      pushToast('error', 'Falha ao entrar', message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="panel stack" style={{ maxWidth: '34rem', margin: '0 auto' }}>
      <header className="stack-sm">
        <p className="eyebrow">Acesso autenticado</p>
        <h1>Entrar na conta</h1>
        <p className="muted small">
          Sessão segura por cookie HttpOnly para gerir fornecedores, denúncias e administração.
        </p>
      </header>

      {errors.form ? (
        <div className="alert alert-danger" role="alert">
          {errors.form}
        </div>
      ) : null}

      <form className="stack" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <div className="field">
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            className={`input ${errors.email ? 'input-invalid' : ''}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FieldError message={errors.email} />
        </div>

        <div className="field">
          <label htmlFor="login-password">Palavra-passe</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            className={`input ${errors.password ? 'input-invalid' : ''}`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <FieldError message={errors.password} />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'A entrar...' : 'Entrar'}
        </button>
      </form>

      <p className="small muted" style={{ margin: 0 }}>
        Ainda não tem conta? <Link to="/registar">Criar conta</Link>
      </p>
    </section>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { pushToast } = useToast()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{
    fullName?: string
    email?: string
    password?: string
    form?: string
  }>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { fullName?: string; email?: string; password?: string } = {}
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Indique o nome completo.'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Indique um endereço de e-mail válido.'
    }
    if (password.length < 12) {
      nextErrors.password = 'A palavra-passe deve ter pelo menos 12 caracteres.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSubmitting(true)
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        }),
      })
      pushToast('success', 'Conta criada', 'Pode agora entrar com as suas credenciais.')
      navigate('/entrar')
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Não foi possível criar a conta.'
      setErrors({ form: message })
      pushToast('error', 'Erro no registo', message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="panel stack" style={{ maxWidth: '34rem', margin: '0 auto' }}>
      <header className="stack-sm">
        <p className="eyebrow">Novo registo</p>
        <h1>Criar conta</h1>
        <p className="muted small">
          Necessária para registar um fornecedor ou submeter denúncias com evidências.
        </p>
      </header>

      {errors.form ? (
        <div className="alert alert-danger" role="alert">
          {errors.form}
        </div>
      ) : null}

      <form className="stack" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <div className="field">
          <label htmlFor="reg-name">Nome completo</label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            className={`input ${errors.fullName ? 'input-invalid' : ''}`}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <FieldError message={errors.fullName} />
        </div>

        <div className="field">
          <label htmlFor="reg-email">E-mail</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            className={`input ${errors.email ? 'input-invalid' : ''}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FieldError message={errors.email} />
        </div>

        <div className="field">
          <label htmlFor="reg-password">Palavra-passe (mínimo 12 caracteres)</label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            className={`input ${errors.password ? 'input-invalid' : ''}`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <FieldError message={errors.password} />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'A registar...' : 'Criar conta'}
        </button>
      </form>

      <p className="small muted" style={{ margin: 0 }}>
        Já possui conta? <Link to="/entrar">Entrar</Link>
      </p>
    </section>
  )
}
