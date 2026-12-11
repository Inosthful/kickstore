import { beforeEach, describe, expect, it } from 'vitest'
import type { Order } from '@/api/client'
import { readLastOrder, saveLastOrder } from '@/composables/lastOrder'

describe('dernière commande', () => {
  beforeEach(() => sessionStorage.clear())

  it('relit la commande enregistrée', () => {
    saveLastOrder({ id: 12, total: 53100 } as Order)

    expect(readLastOrder()).toMatchObject({ id: 12, total: 53100 })
  })

  it('renvoie null sans commande ou si le stockage est corrompu', () => {
    expect(readLastOrder()).toBeNull()

    sessionStorage.setItem('kickstore.lastOrder', '{pas du json')
    expect(readLastOrder()).toBeNull()
  })
})
