export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly estimatedEndAt?: string | null,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

let unauthorizedHandler: (() => void) | null = null
let maintenanceHandler: ((payload: { message: string; estimatedEndAt: string | null }) => void) | null =
  null

export function registerApiHandlers(handlers: {
  onUnauthorized?: () => void
  onMaintenance?: (payload: { message: string; estimatedEndAt: string | null }) => void
}) {
  unauthorizedHandler = handlers.onUnauthorized ?? null
  maintenanceHandler = handlers.onMaintenance ?? null
}

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE}${normalized}`
}

async function parseErrorBody(response: Response): Promise<{
  message: string
  code?: string
  estimatedEndAt?: string | null
}> {
  try {
    const data = (await response.json()) as {
      message?: string | string[]
      code?: string
      estimatedEndAt?: string | null
    }
    const rawMsg = Array.isArray(data.message) ? data.message.join('; ') : data.message
    return {
      message: rawMsg || `Erro HTTP ${response.status}.`,
      code: data.code,
      estimatedEndAt: data.estimatedEndAt ?? null,
    }
  } catch {
    return { message: `Erro HTTP ${response.status}.` }
  }
}

async function fetchChecked(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(buildApiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    const parsed = await parseErrorBody(response)
    if (response.status === 503 && parsed.code === 'MAINTENANCE_MODE') {
      maintenanceHandler?.({
        message: parsed.message,
        estimatedEndAt: parsed.estimatedEndAt ?? null,
      })
    } else if (response.status === 401 && !path.startsWith('/api/auth/')) {
      unauthorizedHandler?.()
    }
    throw new ApiError(response.status, parsed.message, parsed.code, parsed.estimatedEndAt)
  }

  return response
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchChecked(path, options)
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export async function downloadPrivateFile(path: string, fallbackName: string): Promise<void> {
  const response = await fetchChecked(path, { method: 'GET' })
  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition') ?? ''
  const match = /filename="([^"]+)"/i.exec(disposition)
  const fileName = match?.[1] || fallbackName

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
