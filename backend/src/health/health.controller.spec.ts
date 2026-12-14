import { HealthController } from './health.controller'

describe('HealthController', () => {
  it('reports the service as healthy', () => {
    expect(new HealthController().status()).toEqual({
      status: 'ok',
      service: 'directorio-server',
    })
  })
})
