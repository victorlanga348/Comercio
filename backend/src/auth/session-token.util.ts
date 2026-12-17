import { createHash } from 'node:crypto'

export const SESSION_COOKIE_NAME = 'directorio_session'

export function readSessionCookie(header: string | undefined): string | undefined {
  return header
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    ?.slice(SESSION_COOKIE_NAME.length + 1)
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
