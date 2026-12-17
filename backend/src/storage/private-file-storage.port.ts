import { BadRequestException } from '@nestjs/common'
import { basename } from 'node:path'

export const PRIVATE_FILE_STORAGE = 'PRIVATE_FILE_STORAGE'
export const MAX_VERIFICATION_FILE_BYTES = 5 * 1024 * 1024

export const ALLOWED_VERIFICATION_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const

export type AllowedVerificationMimeType = (typeof ALLOWED_VERIFICATION_MIME_TYPES)[number]

export interface UploadedVerificationFile {
  originalname: string
  mimetype: string
  size: number
  buffer: Buffer
}

export interface PrivateFilePutInput {
  key: string
  buffer: Buffer
  mimeType: string
}

export interface PrivateFilePutResult {
  storageKey: string
  sizeBytes: number
  checksumSha256: string
}

export interface PrivateFileStoragePort {
  put(input: PrivateFilePutInput): Promise<PrivateFilePutResult>
  get(key: string): Promise<Buffer>
  delete(key: string): Promise<void>
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function assertSafeStorageKey(key: string): void {
  if (!UUID_REGEX.test(key)) {
    throw new BadRequestException('Chave de armazenamento inválida.')
  }
}

export function sanitizeOriginalFileName(rawName: string): string {
  const base = basename(rawName || 'documento')
  const cleaned = base
    .replace(/[\r\n\t\0"\\/;]/g, '_')
    .trim()
    .slice(0, 255)
  return cleaned.length > 0 ? cleaned : 'documento'
}

function matchesMagicBytes(buffer: Buffer, mimeType: AllowedVerificationMimeType): boolean {
  if (mimeType === 'application/pdf') {
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    )
  }

  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }

  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    )
  }

  return false
}

export function validatePrivateUpload(
  file: UploadedVerificationFile | undefined,
  label = 'verificação',
): void {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new BadRequestException(`Ficheiro de ${label} obrigatório.`)
  }
  if (file.size <= 0 || file.buffer.length <= 0) {
    throw new BadRequestException('O ficheiro não pode estar vazio.')
  }
  if (
    file.size > MAX_VERIFICATION_FILE_BYTES ||
    file.buffer.length > MAX_VERIFICATION_FILE_BYTES
  ) {
    throw new BadRequestException('O ficheiro excede o limite máximo de 5 MB.')
  }

  const normalizedMime = file.mimetype?.trim().toLowerCase()
  if (
    !ALLOWED_VERIFICATION_MIME_TYPES.includes(normalizedMime as AllowedVerificationMimeType)
  ) {
    throw new BadRequestException('Tipo de ficheiro não permitido (permitidos: PDF, JPEG, PNG).')
  }

  if (!matchesMagicBytes(file.buffer, normalizedMime as AllowedVerificationMimeType)) {
    throw new BadRequestException('O conteúdo do ficheiro não corresponde ao tipo MIME declarado.')
  }
}

export function validateVerificationUpload(file: UploadedVerificationFile | undefined): void {
  validatePrivateUpload(file, 'verificação')
}

export function validateReportEvidenceUpload(file: UploadedVerificationFile | undefined): void {
  validatePrivateUpload(file, 'evidência')
}
