import { describe, expect, it } from 'vitest'
import { discountFor } from '../../src/services/promo'

describe('discountFor', () => {
  it('applique le pourcentage du code sur le sous-total', () => {
    expect(discountFor(25000, { code: 'KICK10', status: 'applied', percent: 10 })).toBe(2500)
  })

  it('arrondit au centime', () => {
    expect(discountFor(999, { code: 'KICK10', status: 'applied', percent: 10 })).toBe(100)
  })

  it.each(['expired', 'invalid'] as const)('ne donne aucune remise pour un code %s', (status) => {
    expect(discountFor(25000, { code: 'ETE20', status })).toBe(0)
  })

  it('ne donne aucune remise sans code', () => {
    expect(discountFor(25000)).toBe(0)
  })
})
