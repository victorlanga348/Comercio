const DEFAULT_DEV_ORIGINS = ['http://localhost:5173']

function normalizeOrigin(raw: string): string {
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error(`Origem CORS inválida: "${raw}".`)
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocolo de origem CORS não suportado: "${raw}".`)
  }

  return parsed.origin
}

export function getAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = (env.CORS_ORIGIN ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map(normalizeOrigin)

  const unique = Array.from(new Set(configured))
  if (unique.length > 0) {
    return unique
  }

  if (env.NODE_ENV === 'production') {
    throw new Error('CORS_ORIGIN deve estar configurado em produção.')
  }

  return [...DEFAULT_DEV_ORIGINS]
}
