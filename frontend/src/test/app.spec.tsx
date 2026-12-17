import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { ConfirmModal } from '../components/ConfirmModal'
import { ToastProvider } from '../components/ToastContext'
import { safeRedirectTarget } from '../features/public/AuthPages'
import { ApiError, downloadPrivateFile, registerApiHandlers } from '../lib/api/client'
import { AuthProvider } from '../lib/auth/AuthContext'

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.toString() : input.url
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderWithRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('Sprint S7 Frontend UI flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders skeleton loading, transparent national ranking policy, public search items, and retry on error', async () => {
    let failSearch = true
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/system/maintenance')) {
        return jsonResponse({ enabled: false, message: null, estimatedEndAt: null, updatedAt: null })
      }
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ message: 'Sessão inválida' }, 401)
      }
      if (url.startsWith('/api/catalog/')) {
        return jsonResponse([])
      }
      if (url.startsWith('/api/public/search')) {
        if (failSearch) {
          return jsonResponse({ message: 'Falha temporária na pesquisa' }, 500)
        }
        return jsonResponse({
          items: [
            {
              id: 'offer-1',
              declaredOrigin: 'NATIONAL',
              verifiedOrigin: 'NATIONAL',
              effectiveOrigin: 'NATIONAL',
              originStatus: 'VERIFIED',
              availabilityStatus: 'AVAILABLE',
              updatedAt: '2026-12-17T10:00:00.000Z',
              product: {
                id: 'p1',
                name: 'Milho Branco',
                slug: 'milho-branco',
                category: { id: 'c1', name: 'Cereais', slug: 'cereais' },
                unit: { id: 'u1', name: 'Quilograma', symbol: 'kg' },
              },
              supplier: {
                id: 'sup-1',
                displayName: 'Cooperativa Boane',
                verification: {
                  status: 'VERIFIED',
                  verifiedAt: '2026-12-16T09:00:00.000Z',
                  disclaimer: 'Não constitui garantia absoluta.',
                },
                publicLocations: [
                  {
                    id: 'sl1',
                    name: 'Sede',
                    location: { id: 'loc1', name: 'Boane', code: 'BOANE', type: 'DISTRICT' },
                  },
                ],
                supplyAreas: [],
              },
              publicPrice: { amount: '45.00', currency: 'MZN' },
              capacity: { quantity: '500', unit: { id: 'u1', name: 'Quilograma', symbol: 'kg' } },
              modalities: [],
            },
          ],
          total: 1,
          page: 1,
          pageSize: 12,
          hasNext: false,
          rankingPolicy: 'national-priority-v1',
        })
      }
      return jsonResponse({})
    })

    renderWithRoute('/')

    expect(screen.getByLabelText('A pesquisar ofertas alimentares...')).toBeInTheDocument()

    await waitFor(() => expect(screen.getByText('Falha temporária na pesquisa')).toBeInTheDocument())

    failSearch = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    await waitFor(() => expect(screen.getByText('Milho Branco')).toBeInTheDocument())
    expect(screen.getByText('national-priority-v1')).toBeInTheDocument()
    expect(screen.getByText('Cooperativa Boane')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalled()
  })

  it('displays public supplier profile with verification disclaimer and auth link to report', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/system/maintenance')) {
        return jsonResponse({ enabled: false, message: null, estimatedEndAt: null, updatedAt: null })
      }
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ message: 'Sessão inválida' }, 401)
      }
      if (url.endsWith('/api/suppliers/sup-1')) {
        return jsonResponse({
          id: 'sup-1',
          displayName: 'Fornecedor Marracuene',
          legalName: 'Marracuene Alimentos Lda',
          status: 'APPROVED',
          contacts: [{ id: 'c1', label: 'Linha', value: '+258 84 000 0000' }],
          locations: [],
          supplyAreas: [],
          types: [{ supplierType: { id: 't1', name: 'Produtor', isActive: true } }],
          verification: {
            status: 'VERIFIED',
            verifiedAt: '2026-12-16T08:00:00.000Z',
            disclaimer: 'Verificação documental não constitui garantia absoluta.',
          },
        })
      }
      if (url.startsWith('/api/public/search')) {
        return jsonResponse({
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          hasNext: false,
          rankingPolicy: 'national-priority-v1',
        })
      }
      return jsonResponse({})
    })

    renderWithRoute('/fornecedores/sup-1')

    await waitFor(() => expect(screen.getByText('Fornecedor Marracuene')).toBeInTheDocument())
    expect(
      screen.getByText('Verificação documental não constitui garantia absoluta.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Entrar para denunciar' })).toBeInTheDocument()
  })

  it('validates login inline with noValidate and blocks unauthenticated access to /fornecedor', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/system/maintenance')) {
        return jsonResponse({ enabled: false, message: null, estimatedEndAt: null, updatedAt: null })
      }
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ message: 'Sessão inválida' }, 401)
      }
      return jsonResponse({})
    })

    renderWithRoute('/fornecedor')

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Entrar na conta' })).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(screen.getByText('Indique um endereço de e-mail válido.')).toBeInTheDocument()
    expect(screen.getByText('Indique a sua palavra-passe.')).toBeInTheDocument()
  })

  it('blocks non-admin visitors during maintenance and displays bypass banner for ADMIN', async () => {
    let asAdmin = false
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/system/maintenance')) {
        return jsonResponse({
          enabled: true,
          message: 'Actualização programada dos servidores.',
          estimatedEndAt: '2026-12-18T02:00:00.000Z',
          updatedAt: '2026-12-17T10:00:00.000Z',
        })
      }
      if (url.endsWith('/api/auth/me')) {
        if (!asAdmin) return jsonResponse({ message: 'Sem sessão' }, 401)
        return jsonResponse({
          user: {
            id: 'admin-1',
            email: 'admin@example.mz',
            fullName: 'Admin MZ',
            status: 'ACTIVE',
            roles: ['ADMIN'],
          },
        })
      }
      if (url.startsWith('/api/notifications')) return jsonResponse([])
      if (url.startsWith('/api/catalog/')) return jsonResponse([])
      if (url.startsWith('/api/public/search')) {
        return jsonResponse({
          items: [],
          total: 0,
          page: 1,
          pageSize: 12,
          hasNext: false,
          rankingPolicy: 'national-priority-v1',
        })
      }
      return jsonResponse({})
    })

    const first = renderWithRoute('/')
    await waitFor(() =>
      expect(screen.getByText('Plataforma temporariamente indisponível')).toBeInTheDocument(),
    )
    expect(screen.getByText('Actualização programada dos servidores.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Acesso administrativo' })).toBeInTheDocument()
    first.unmount()

    asAdmin = true
    renderWithRoute('/')
    await waitFor(() => expect(screen.getByText('Modo de manutenção activo')).toBeInTheDocument())
  })

  it('marks unread notifications as read and validates reason in ConfirmModal', async () => {
    let unread = true
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/system/maintenance')) {
        return jsonResponse({ enabled: false, message: null, estimatedEndAt: null, updatedAt: null })
      }
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({
          user: {
            id: 'u-1',
            email: 'user@example.mz',
            fullName: 'Utilizador MZ',
            status: 'ACTIVE',
            roles: [],
          },
        })
      }
      if (url.includes('/api/notifications') && (!init?.method || init.method === 'GET')) {
        if (!unread) return jsonResponse([])
        return jsonResponse([
          {
            id: 'n-1',
            recipientUserId: 'u-1',
            type: 'REPORT_RECEIVED',
            reportId: 'r-1',
            supplierId: null,
            title: 'Denúncia registada',
            body: 'Recebida para triagem.',
            isRead: false,
            createdAt: '2026-12-17T12:00:00.000Z',
            readAt: null,
          },
        ])
      }
      if (url.endsWith('/api/notifications/n-1/read') && init?.method === 'POST') {
        unread = false
        return jsonResponse({ id: 'n-1', isRead: true })
      }
      return jsonResponse({})
    })

    const onConfirm = vi.fn()
    render(
      <MemoryRouter initialEntries={['/notificacoes']}>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
            <ConfirmModal
              open
              title="Suspender fornecedor"
              description="Confirme o motivo."
              requireReason
              onCancel={() => undefined}
              onConfirm={onConfirm}
            />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText('Denúncia registada')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como lida' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications/n-1/read',
        expect.objectContaining({ method: 'POST', credentials: 'include' }),
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(screen.getByText('Indique um motivo com pelo menos 5 caracteres.')).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Motivo/), {
      target: { value: 'Irregularidade verificada' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(onConfirm).toHaveBeenCalledWith('Irregularidade verificada')
  })

  it('sanitizes malicious open redirects and clears session on 401 from downloadPrivateFile', async () => {
    expect(safeRedirectTarget('/\\evil.example')).toBe('/')
    expect(safeRedirectTarget('//evil.example')).toBe('/')
    expect(safeRedirectTarget('https://evil.example')).toBe('/')
    expect(safeRedirectTarget('/fornecedor\nheader')).toBe('/')
    expect(safeRedirectTarget('/fornecedor?tab=offers')).toBe('/fornecedor?tab=offers')

    const onUnauthorized = vi.fn()
    registerApiHandlers({ onUnauthorized })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ message: 'Sessão expirada' }, 401),
    )

    await expect(
      downloadPrivateFile('/api/verification/documents/doc-1/download', 'doc.pdf'),
    ).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})
