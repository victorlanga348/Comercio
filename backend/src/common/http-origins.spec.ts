import { getAllowedOrigins } from './http-origins'

describe('getAllowedOrigins', () => {
  it('throws in production when CORS_ORIGIN is missing or empty', () => {
    expect(() => getAllowedOrigins({ NODE_ENV: 'production' })).toThrow(/CORS_ORIGIN/)
    expect(() => getAllowedOrigins({ NODE_ENV: 'production', CORS_ORIGIN: ' ,  ' })).toThrow(/CORS_ORIGIN/)
  })

  it('normalizes and trims configured origins in production', () => {
    expect(
      getAllowedOrigins({
        NODE_ENV: 'production',
        CORS_ORIGIN: ' https://directorio.mz/ , https://admin.directorio.mz ',
      }),
    ).toEqual(['https://directorio.mz', 'https://admin.directorio.mz'])
  })

  it('rejects malformed origin values', () => {
    expect(() =>
      getAllowedOrigins({ NODE_ENV: 'production', CORS_ORIGIN: 'not-a-valid-url' }),
    ).toThrow(/origem/i)
  })

  it('falls back to localhost Vite origin only outside production', () => {
    expect(getAllowedOrigins({ NODE_ENV: 'development' })).toEqual(['http://localhost:5173'])
    expect(getAllowedOrigins({ NODE_ENV: 'test' })).toEqual(['http://localhost:5173'])
  })
})
