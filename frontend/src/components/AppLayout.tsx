import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth/AuthContext'
import { useToast } from './ToastContext'

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, isStaff, unreadNotifications, logout } = useAuth()
  const { pushToast } = useToast()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    pushToast('info', 'Sessão terminada')
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <>
      <a className="skip-link" href="#conteudo-principal">
        Saltar para o conteúdo principal
      </a>

      <header className="app-header">
        <div className="header-inner">
          <Link className="brand-link" to="/" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" aria-hidden="true" />
            <span>Directório Alimentar MZ</span>
          </Link>

          <button
            type="button"
            className="nav-toggle"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? 'Fechar menu' : 'Menu'}
          </button>

          <nav id="main-nav" className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Navegação principal">
            <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
              Pesquisar
            </NavLink>

            {user ? (
              <>
                <NavLink to="/fornecedor" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Área do Fornecedor
                </NavLink>
                <NavLink to="/denuncias" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Denúncias
                </NavLink>
                <NavLink to="/notificacoes" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Notificações
                  {unreadNotifications > 0 ? (
                    <span className="nav-badge" aria-label={`${unreadNotifications} por ler`}>
                      {unreadNotifications}
                    </span>
                  ) : null}
                </NavLink>
                {isStaff ? (
                  <NavLink to="/admin" className="nav-link" onClick={() => setMenuOpen(false)}>
                    Administração
                  </NavLink>
                ) : null}
                <button type="button" className="btn btn-sm" onClick={() => void handleLogout()}>
                  Sair ({user.fullName.split(' ')[0]})
                </button>
              </>
            ) : (
              <>
                <NavLink to="/entrar" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Entrar
                </NavLink>
                <NavLink to="/registar" className="nav-link" onClick={() => setMenuOpen(false)}>
                  Criar conta
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="app-main" id="conteudo-principal">
        {children}
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <span>Directório Nacional de Fornecedores Alimentares de Moçambique · Carácter informativo</span>
          <span>A verificação documental não constitui garantia comercial ou sanitária absoluta.</span>
        </div>
      </footer>
    </>
  )
}
