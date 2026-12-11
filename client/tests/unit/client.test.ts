import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Reply = { status: number; body?: unknown }

// faux serveur : le jeton CSRF puis les réponses prévues pour chaque chemin
function server(routes: Record<string, Reply | Reply[]>) {
  let token = 0
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const path = new URL(String(input)).pathname
    if (path === '/api/auth/csrf') return Response.json({ csrfToken: `jeton-${++token}` })
    const route = routes[path]
    const reply = Array.isArray(route) ? route.shift()! : route
    return reply.body === undefined
      ? new Response(null, { status: reply.status })
      : new Response(JSON.stringify(reply.body), { status: reply.status })
  })
}

// le jeton est gardé en mémoire dans le module, on le recharge à chaque test
async function client() {
  vi.resetModules()
  return import('@/api/client')
}

const sent = (fetch: ReturnType<typeof server>, path: string) =>
  fetch.mock.calls.filter(([url]) => String(url).endsWith(path)).map(([, init]) => init!)

describe('client api', () => {
  beforeEach(() => vi.restoreAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('renvoie le corps de la réponse et envoie les cookies', async () => {
    const fetch = server({ '/api/products/1/stock': { status: 200, body: { sizes: [{ size: 42, stock: 3 }] } } })
    const { api } = await client()

    expect(await api.getStock(1)).toEqual([{ size: 42, stock: 3 }])
    expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: 'include' })
  })

  it("envoie le jeton CSRF sur les POST et ne le demande qu'une fois", async () => {
    const fetch = server({ '/api/orders': { status: 201, body: { id: 1 } } })
    const { api } = await client()

    await api.createOrder({} as never)
    await api.createOrder({} as never)

    expect(sent(fetch, '/api/auth/csrf')).toHaveLength(1)
    const [first] = sent(fetch, '/api/orders')
    expect(first).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'jeton-1' },
    })
  })

  it('reprend un jeton et rejoue la requête si le serveur le refuse', async () => {
    const fetch = server({
      '/api/auth/logout': [
        { status: 403, body: { code: 'CSRF_INVALID', message: 'Jeton CSRF invalide' } },
        { status: 204 },
      ],
    })
    const { api } = await client()

    await expect(api.logout()).resolves.toBeUndefined()
    expect(
      sent(fetch, '/api/auth/logout').map((init) => (init.headers as Record<string, string>)['X-CSRF-Token']),
    ).toEqual(['jeton-1', 'jeton-2'])
  })

  it('transforme une 409 en ApiError avec les conflits', async () => {
    server({
      '/api/orders': {
        status: 409,
        body: { code: 'OUT_OF_STOCK', message: 'Stock', conflicts: [{ productId: 1, size: 42 }] },
      },
    })
    const { api, ApiError } = await client()

    const error = await api.createOrder({} as never).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'OUT_OF_STOCK', conflicts: [{ productId: 1, size: 42 }] })
  })

  it('signale un serveur injoignable avec le statut 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const { api } = await client()

    const error = await api.listProducts().catch((e) => e)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', message: 'Serveur injoignable' })
  })

  it('redemande le jeton si la première demande a échoué', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { api } = await client()
    await expect(api.logout()).rejects.toMatchObject({ status: 0 })

    fetch.mockImplementation(async (input) =>
      String(input).endsWith('/csrf') ? Response.json({ csrfToken: 'ok' }) : new Response(null, { status: 204 }),
    )
    await expect(api.logout()).resolves.toBeUndefined()
  })

  it('accepte une erreur sans corps JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    const { api } = await client()

    const error = await api.listProducts().catch((e) => e)
    expect(error).toMatchObject({ status: 502, issues: [], conflicts: [] })
  })
})
