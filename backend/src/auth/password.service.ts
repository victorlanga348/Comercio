import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>

const KEY_LENGTH = 64
const COST = 16_384
const BLOCK_SIZE = 8
const PARALLELIZATION = 1

export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex')
    const derivedKey = await this.derive(password, salt)

    return [
      'scrypt',
      COST,
      BLOCK_SIZE,
      PARALLELIZATION,
      salt,
      derivedKey.toString('hex'),
    ].join('$')
  }

  async verify(password: string, encodedHash: string): Promise<boolean> {
    const parts = encodedHash.split('$')
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false

    const [, cost, blockSize, parallelization, salt, expectedHex] = parts
    if (
      Number(cost) !== COST ||
      Number(blockSize) !== BLOCK_SIZE ||
      Number(parallelization) !== PARALLELIZATION ||
      !/^[a-f0-9]{32}$/.test(salt) ||
      !/^[a-f0-9]{128}$/.test(expectedHex)
    ) {
      return false
    }

    const expected = Buffer.from(expectedHex, 'hex')
    const actual = await this.derive(password, salt)
    return timingSafeEqual(actual, expected)
  }

  private derive(password: string, salt: string): Promise<Buffer> {
    return scryptAsync(password, salt, KEY_LENGTH, {
      N: COST,
      r: BLOCK_SIZE,
      p: PARALLELIZATION,
      maxmem: 32 * 1024 * 1024,
    })
  }
}
