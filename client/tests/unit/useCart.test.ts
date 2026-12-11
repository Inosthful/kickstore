import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CartLineInput, CartValidation } from '@/api/client'
import { dunk } from '../fixtures'

const { validateCart } = vi.hoisted(() => ({ validateCart: vi.fn() }))
vi.mock('@/api/client', () => ({ api: { validateCart } }))

// réponse du serveur : même stock et même prix pour toutes les lignes
function server({ stock = 10, price = dunk.price } = {}) {
  validateCart.mockImplementation(async (items: CartLineInput[], promoCode?: string): Promise<CartValidation> => {
    const lines = items.map((item) => ({
      ...item,
      name: 'Nike Dunk Low Panda',
      unitPrice: price,
      lineTotal: price * item.quantity,
      stock,
      status: stock >= item.quantity ? ('ok' as const) : ('insufficient_stock' as const),
    }))
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0)
    const applied = promoCode === 'KICK10'
    const discount = applied ? subtotal / 10 : 0
    return {
      items: lines,
      subtotal,
      discount,
      total: subtotal - discount,
      valid: lines.every((l) => l.status === 'ok'),
      promo: promoCode
        ? { code: promoCode, status: applied ? 'applied' : 'invalid', percent: applied ? 10 : undefined }
        : undefined,
    }
  })
}

// le panier est un état global au module : on le recharge à chaque test
async function freshCart() {
  vi.resetModules()
  const { useCart } = await import('@/composables/useCart')
  return useCart()
}

beforeEach(() => {
  localStorage.clear()
  validateCart.mockReset()
  server()
})

describe('useCart', () => {
  it('ajoute une paire et cumule la même pointure', async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    cart.add(dunk, 42)
    cart.add(dunk, 43)

    expect(cart.items.value).toHaveLength(2)
    expect(cart.count.value).toBe(3)
    expect(cart.quantityInCart(dunk.id, 42)).toBe(2)
  })

  it('bloque la quantité entre 1 et 5', async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    const [item] = cart.items.value

    cart.setQuantity(item, 12)
    expect(item.quantity).toBe(5)
    cart.setQuantity(item, 0)
    expect(item.quantity).toBe(1)
  })

  it('reprend le prix renvoyé par le serveur', async () => {
    server({ price: 15000 })
    const cart = await freshCart()
    cart.add(dunk, 42)
    await cart.revalidate()

    expect(cart.items.value[0].unitPrice).toBe(15000)
    expect(cart.total.value).toBe(15000)
    expect(cart.canCheckout.value).toBe(true)
  })

  it('empêche la commande quand le stock ne suit plus', async () => {
    server({ stock: 1 })
    const cart = await freshCart()
    cart.add(dunk, 42)
    cart.add(dunk, 42)
    await cart.revalidate()

    const [item] = cart.items.value
    expect(cart.hasIssues.value).toBe(true)
    expect(cart.canCheckout.value).toBe(false)
    expect(cart.maxFor(item)).toBe(1)
  })

  it('empêche la commande si le panier ne peut pas être vérifié', async () => {
    validateCart.mockRejectedValue(new Error('réseau'))
    const cart = await freshCart()
    cart.add(dunk, 42)
    await cart.revalidate()

    expect(cart.validationFailed.value).toBe(true)
    expect(cart.canCheckout.value).toBe(false)
  })

  it('applique un code promo saisi en minuscules', async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    cart.applyPromo(' kick10 ')
    await cart.revalidate()

    expect(validateCart).toHaveBeenLastCalledWith([{ productId: dunk.id, size: 42, quantity: 1 }], 'KICK10')
    expect(cart.appliedCode.value).toBe('KICK10')
    expect(cart.total.value).toBe(10800)
    expect(localStorage.getItem('kickstore.promo')).toBe('KICK10')
  })

  it("n'applique pas un code refusé", async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    cart.applyPromo('NIMPORTE')
    await cart.revalidate()

    expect(cart.appliedCode.value).toBeUndefined()
    expect(cart.discount.value).toBe(0)
  })

  it('garde le panier dans le localStorage', async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    await vi.waitFor(() => expect(localStorage.getItem('kickstore.cart')).toContain('"size":42'))

    const reloaded = await freshCart()
    expect(reloaded.count.value).toBe(1)
  })

  it('ignore un panier stocké corrompu', async () => {
    localStorage.setItem('kickstore.cart', JSON.stringify([{ productId: 'x' }, 'nimporte']))

    expect((await freshCart()).count.value).toBe(0)
  })

  it('vide le panier et le code promo', async () => {
    const cart = await freshCart()
    cart.add(dunk, 42)
    cart.applyPromo('KICK10')
    cart.clear()
    await cart.revalidate()

    expect(cart.count.value).toBe(0)
    expect(cart.promoCode.value).toBe('')
    expect(cart.canCheckout.value).toBe(false)
  })
})
