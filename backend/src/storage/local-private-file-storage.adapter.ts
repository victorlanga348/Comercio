import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import {
  assertSafeStorageKey,
  PrivateFilePutInput,
  PrivateFilePutResult,
  PrivateFileStoragePort,
} from './private-file-storage.port'

@Injectable()
export class LocalPrivateFileStorageAdapter implements PrivateFileStoragePort {
  private readonly rootDir: string

  constructor(@Optional() customRootDir?: string) {
    const configured = customRootDir ?? process.env.PRIVATE_STORAGE_DIR
    this.rootDir =
      configured && configured.trim().length > 0
        ? resolve(configured.trim())
        : resolve(process.cwd(), '.private-storage')
  }

  async put(input: PrivateFilePutInput): Promise<PrivateFilePutResult> {
    const filePath = this.resolveKeyPath(input.key)
    await mkdir(this.rootDir, { recursive: true })
    await this.assertNotSymlink(this.rootDir)
    await this.assertNotSymlink(filePath)
    await writeFile(filePath, input.buffer, { flag: 'wx' })
    const checksumSha256 = createHash('sha256').update(input.buffer).digest('hex')

    return {
      storageKey: input.key,
      sizeBytes: input.buffer.length,
      checksumSha256,
    }
  }

  async get(key: string): Promise<Buffer> {
    const filePath = this.resolveKeyPath(key)
    await this.assertNotSymlink(this.rootDir)
    await this.assertNotSymlink(filePath)
    try {
      return await readFile(filePath)
    } catch {
      throw new NotFoundException('Ficheiro de verificação não encontrado no armazenamento privado.')
    }
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveKeyPath(key)
    await this.assertNotSymlink(this.rootDir)
    await this.assertNotSymlink(filePath)
    await rm(filePath, { force: true })
  }

  private async assertNotSymlink(targetPath: string): Promise<void> {
    try {
      const stats = await lstat(targetPath)
      if (stats.isSymbolicLink()) {
        throw new BadRequestException('Links simbólicos não são permitidos no armazenamento privado.')
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return
      }
      throw error
    }
  }

  private resolveKeyPath(key: string): string {
    assertSafeStorageKey(key)
    const resolved = resolve(this.rootDir, `${key}.bin`)
    const rootWithSep = this.rootDir.endsWith(sep) ? this.rootDir : `${this.rootDir}${sep}`
    if (!resolved.startsWith(rootWithSep)) {
      throw new BadRequestException('Caminho de armazenamento inválido.')
    }
    return resolved
  }
}
