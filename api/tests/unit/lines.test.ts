import { describe, expect, it } from 'vitest'
import { mergeLines } from '../../src/services/lines'

describe('mergeLines', () => {
  it("additionne les quantités d'une même paire dans la même pointure", () => {
    const lines = mergeLines([
      { productId: 1, size: 42, quantity: 1 },
      { productId: 1, size: 42, quantity: 2 },
    ])

    expect(lines).toEqual([{ productId: 1, size: 42, quantity: 3 }])
  })

  it('garde séparées deux pointures ou deux paires différentes', () => {
    const lines = mergeLines([
      { productId: 1, size: 42, quantity: 1 },
      { productId: 1, size: 43, quantity: 1 },
      { productId: 2, size: 42, quantity: 1 },
    ])

    expect(lines).toHaveLength(3)
  })

  it('ne modifie pas les lignes reçues', () => {
    const input = [
      { productId: 1, size: 42, quantity: 1 },
      { productId: 1, size: 42, quantity: 1 },
    ]
    mergeLines(input)

    expect(input[0].quantity).toBe(1)
  })
})
