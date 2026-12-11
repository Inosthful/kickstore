import { afterEach, describe, expect, it } from 'vitest'
import { api, ApiError, type OrderRequest } from '@/api/client'

// tourne contre le mock Prism généré depuis openapi.yaml (npm run test:int)

const order: OrderRequest = {
  customer: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
  address: { street: '1 rue des Sneakers', postalCode: '75011', city: 'Paris' },
  items: [{ productId: 1, size: 42, quantity: 1 }],
}

const prefer = (code: number) => history.replaceState(null, '', `/checkout?prefer=${code}`)

afterEach(() => history.replaceState(null, '', '/'))

describe('client api contre le contrat', () => {
  it('récupère le catalogue avec le modèle 3D de chaque paire', async () => {
    const products = await api.listProducts()

    expect(products.length).toBeGreaterThan(0)
    expect(products[0]).toMatchObject({ id: expect.any(Number), price: expect.any(Number) })
    expect(products[0].model.url).toMatch(/\.glb$/)
  })

  it('récupère le stock par pointure', async () => {
    const sizes = await api.getStock(1)

    expect(sizes).toContainEqual({ size: 42.5, stock: 1 })
  })

  it('revalide le panier avec un code promo', async () => {
    const cart = await api.validateCart(order.items, 'KICK10')

    expect(cart.promo).toEqual({ code: 'KICK10', status: 'applied', percent: 10 })
    expect(cart.total).toBe(cart.subtotal - cart.discount)
  })

  it('crée une commande', async () => {
    const created = await api.createOrder(order)

    expect(created.status).toBe('confirmed')
    expect(created.items[0]).toMatchObject({ productId: 1, size: 42 })
  })

  it('remonte une rupture de stock (409) avec les paires concernées', async () => {
    prefer(409)
    const error = await api.createOrder(order).catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.conflicts[0]).toMatchObject({ productId: 1, size: 42, available: 0 })
  })

  it('remonte les champs invalides (400)', async () => {
    prefer(400)
    const error = await api.createOrder(order).catch((e) => e)

    expect(error.status).toBe(400)
    expect(error.issues).toEqual([{ path: 'address.postalCode', message: 'Code postal invalide' }])
  })
})

describe('compte contre le contrat', () => {
  it('connecte le client avec le jeton CSRF', async () => {
    const user = await api.login({ email: 'ada@example.com', password: 'motdepasse' })

    expect(user).toMatchObject({ email: 'ada@example.com', firstName: 'Ada' })
  })

  it('crée un compte', async () => {
    const user = await api.register({
      email: 'ada@example.com',
      password: 'motdepasse',
      firstName: 'Ada',
      lastName: 'Lovelace',
    })

    expect(user.id).toEqual(expect.any(Number))
  })

  it('renvoie 401 sur /me et sur les commandes sans session', async () => {
    await expect(api.me()).rejects.toMatchObject({ status: 401 })
    await expect(api.listOrders()).rejects.toMatchObject({ status: 401 })
  })

  it('déconnecte le client', async () => {
    await expect(api.logout()).resolves.toBeUndefined()
  })
})
