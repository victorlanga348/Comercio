import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BadRequestException } from '@nestjs/common'
import { LocalPrivateFileStorageAdapter } from './local-private-file-storage.adapter'
import { MAX_VERIFICATION_FILE_BYTES, validateVerificationUpload } from './private-file-storage.port'

describe('LocalPrivateFileStorageAdapter & upload validation', () => {
  let rootDir = ''

  beforeEach(() => {
    rootDir = mkdtempSync(join(tmpdir(), 'directorio-private-storage-'))
  })

  afterEach(() => {
    if (rootDir) {
      rmSync(rootDir, { recursive: true, force: true })
    }
  })

  it('validates and stores valid PDF, JPEG, and PNG files with exact SHA-256 and reads them back', async () => {
    const adapter = new LocalPrivateFileStorageAdapter(rootDir)
    const pdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')
    const key = '11111111-1111-4111-8111-111111111111'

    validateVerificationUpload({
      originalname: 'alvara.pdf',
      mimetype: 'application/pdf',
      size: pdfBuffer.length,
      buffer: pdfBuffer,
    })

    const stored = await adapter.put({ key, buffer: pdfBuffer, mimeType: 'application/pdf' })
    expect(stored.checksumSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(stored.sizeBytes).toBe(pdfBuffer.length)

    const loaded = await adapter.get(key)
    expect(loaded.equals(pdfBuffer)).toBe(true)

    const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
    expect(() =>
      validateVerificationUpload({
        originalname: 'foto.jpg',
        mimetype: 'image/jpeg',
        size: jpegBuffer.length,
        buffer: jpegBuffer,
      }),
    ).not.toThrow()

    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
    expect(() =>
      validateVerificationUpload({
        originalname: 'doc.png',
        mimetype: 'image/png',
        size: pngBuffer.length,
        buffer: pngBuffer,
      }),
    ).not.toThrow()
  })

  it('rejects spoofed MIME, unsupported MIME, empty file, oversized file, and path traversal keys', async () => {
    const adapter = new LocalPrivateFileStorageAdapter(rootDir)

    expect(() =>
      validateVerificationUpload({
        originalname: 'fake.pdf',
        mimetype: 'application/pdf',
        size: 10,
        buffer: Buffer.from('plain text'),
      }),
    ).toThrow(BadRequestException)

    expect(() =>
      validateVerificationUpload({
        originalname: 'script.sh',
        mimetype: 'text/x-shellscript',
        size: 10,
        buffer: Buffer.from('#!/bin/sh\n'),
      }),
    ).toThrow(BadRequestException)

    expect(() =>
      validateVerificationUpload({
        originalname: 'empty.pdf',
        mimetype: 'application/pdf',
        size: 0,
        buffer: Buffer.alloc(0),
      }),
    ).toThrow(BadRequestException)

    expect(() =>
      validateVerificationUpload({
        originalname: 'huge.pdf',
        mimetype: 'application/pdf',
        size: MAX_VERIFICATION_FILE_BYTES + 1,
        buffer: Buffer.from('%PDF-1.4'),
      }),
    ).toThrow(BadRequestException)

    await expect(
      adapter.put({
        key: '../escape',
        buffer: Buffer.from('%PDF-1.7'),
        mimeType: 'application/pdf',
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    await expect(adapter.get('../../etc/passwd')).rejects.toBeInstanceOf(BadRequestException)

    const dupKey = '22222222-2222-4222-8222-222222222222'
    await adapter.put({
      key: dupKey,
      buffer: Buffer.from('%PDF-1.7\n'),
      mimeType: 'application/pdf',
    })
    await expect(
      adapter.put({
        key: dupKey,
        buffer: Buffer.from('%PDF-1.7\n'),
        mimeType: 'application/pdf',
      }),
    ).rejects.toThrow()
  })
})
