import { PasswordService } from './password.service'

describe('PasswordService', () => {
  it('hashes a password without storing it in plain text', async () => {
    const service = new PasswordService()

    const hash = await service.hash('correct horse battery staple')

    expect(hash).not.toContain('correct horse battery staple')
    await expect(service.verify('correct horse battery staple', hash)).resolves.toBe(true)
  })

  it('rejects a password that does not match the stored hash', async () => {
    const service = new PasswordService()
    const hash = await service.hash('correct horse battery staple')

    await expect(service.verify('wrong password', hash)).resolves.toBe(false)
  })

  it('rejects malformed hashes safely', async () => {
    const service = new PasswordService()

    await expect(service.verify('any password', 'not-a-password-hash')).resolves.toBe(false)
  })
})
