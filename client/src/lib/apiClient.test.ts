import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('resolveMediaUrl', () => {
  it('keeps relative API paths same-origin', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '/api')
    vi.resetModules()

    const { resolveMediaUrl } = await import('./apiClient')

    expect(resolveMediaUrl('/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718')).toBe(
      '/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718',
    )
  })

  it('prefixes the API origin when the base URL is absolute', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.talma.app/api')
    vi.resetModules()

    const { resolveMediaUrl } = await import('./apiClient')

    expect(resolveMediaUrl('/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718')).toBe(
      'https://api.talma.app/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718',
    )
  })

  it('points legacy localhost photos at the deployed API', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.talma.app/api')
    vi.resetModules()

    const { resolveMediaUrl } = await import('./apiClient')

    expect(resolveMediaUrl('http://localhost:4000/uploads/avatars/photo.png')).toBe(
      'https://api.talma.app/uploads/avatars/photo.png',
    )
  })
})
