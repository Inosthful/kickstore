import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() }))
vi.mock('@/api/client', () => ({ api }))

const ada = { id: 1, email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace', createdAt: '2026-12-01' }

async function freshAuth() {
  vi.resetModules()
  const { useAuth } = await import('@/composables/useAuth')
  return useAuth()
}

beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

describe('useAuth', () => {
  it('récupère le client connecté une seule fois', async () => {
    api.me.mockResolvedValue(ada)
    const auth = await freshAuth()

    await Promise.all([auth.ready(), auth.ready()])
    expect(auth.user.value).toEqual(ada)
    expect(api.me).toHaveBeenCalledTimes(1)
  })

  it('considère le visiteur déconnecté sans session', async () => {
    api.me.mockRejectedValue(new Error('401'))
    const auth = await freshAuth()

    await auth.ready()
    expect(auth.user.value).toBeNull()
  })

  it('garde le client après connexion ou inscription', async () => {
    api.login.mockResolvedValue(ada)
    api.register.mockResolvedValue({ ...ada, id: 2 })
    const auth = await freshAuth()

    await auth.login({ email: ada.email, password: 'motdepasse' })
    expect(auth.user.value?.id).toBe(1)
    await auth.register({ ...ada, password: 'motdepasse' })
    expect(auth.user.value?.id).toBe(2)
  })

  it('oublie le client à la déconnexion', async () => {
    api.login.mockResolvedValue(ada)
    const auth = await freshAuth()
    await auth.login({ email: ada.email, password: 'motdepasse' })

    await auth.logout()
    expect(api.logout).toHaveBeenCalled()
    expect(auth.user.value).toBeNull()
  })

  it('laisse remonter un échec de connexion', async () => {
    api.login.mockRejectedValue(new Error('401'))
    const auth = await freshAuth()

    await expect(auth.login({ email: ada.email, password: 'faux' })).rejects.toThrow()
    expect(auth.user.value).toBeNull()
  })
})
