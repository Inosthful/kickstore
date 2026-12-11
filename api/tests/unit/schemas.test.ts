import { describe, expect, it } from 'vitest'
import { HttpError, parse } from '../../src/errors'
import { cartRequestSchema, MAX_QUANTITY, orderRequestSchema } from '../../src/schemas'

const order = {
  customer: { firstName: ' Ada ', lastName: 'Lovelace', email: 'ada@example.com' },
  address: { street: '1 rue des Sneakers', postalCode: '75011', city: 'Paris' },
  items: [{ productId: 1, size: 42, quantity: 1 }],
}

function issuesOf(fn: () => unknown) {
  try {
    fn()
  } catch (e) {
    if (e instanceof HttpError) return (e.extra.issues as { path: string }[]).map((i) => i.path)
  }
  return []
}

describe('orderRequestSchema', () => {
  it('nettoie les champs texte et met le code promo en majuscules', () => {
    const data = parse(orderRequestSchema, { ...order, promoCode: ' kick10 ' })

    expect(data.customer.firstName).toBe('Ada')
    expect(data.promoCode).toBe('KICK10')
  })

  it('refuse un email ou un code postal invalide', () => {
    const invalid = {
      ...order,
      customer: { ...order.customer, email: 'ada' },
      address: { ...order.address, postalCode: '7501' },
    }

    expect(issuesOf(() => parse(orderRequestSchema, invalid))).toEqual(['customer.email', 'address.postalCode'])
  })

  it('refuse un champ vide une fois nettoyé', () => {
    const invalid = { ...order, address: { ...order.address, city: '   ' } }

    expect(issuesOf(() => parse(orderRequestSchema, invalid))).toEqual(['address.city'])
  })
})

describe('cartRequestSchema', () => {
  it(`limite la quantité à ${MAX_QUANTITY} par ligne`, () => {
    const cart = { items: [{ productId: 1, size: 42, quantity: MAX_QUANTITY + 1 }] }

    expect(issuesOf(() => parse(cartRequestSchema, cart))).toEqual(['items.0.quantity'])
  })

  it('refuse un panier vide', () => {
    expect(issuesOf(() => parse(cartRequestSchema, { items: [] }))).toEqual(['items'])
  })
})
