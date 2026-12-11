import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/api/client'

const reply = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

describe('client api', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renvoie le corps de la réponse', async () => {
    reply(200, { sizes: [{ size: 42, stock: 3 }] })

    expect(await api.getStock(1)).toEqual([{ size: 42, stock: 3 }])
  })

  it('envoie la commande en JSON', async () => {
    const fetch = reply(201, { id: 1 })
    await api.createOrder({ customer: {}, address: {}, items: [] } as never)

    const [url, init] = fetch.mock.calls[0]
    expect(url).toMatch(/\/api\/orders$/)
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } })
  })

  it('transforme une 409 en ApiError avec les conflits', async () => {
    reply(409, { code: 'OUT_OF_STOCK', message: 'Stock insuffisant', conflicts: [{ productId: 1, size: 42 }] })

    const error = await api.createOrder({} as never).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'OUT_OF_STOCK', conflicts: [{ productId: 1, size: 42 }] })
  })

  it('signale un serveur injoignable avec le statut 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await api.listProducts().catch((e) => e)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', message: 'Serveur injoignable' })
  })

  it('accepte une erreur sans corps JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad Gateway', { status: 502 }))

    const error = await api.listProducts().catch((e) => e)
    expect(error).toMatchObject({ status: 502, issues: [], conflicts: [] })
  })
})
