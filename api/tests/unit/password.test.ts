import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../../src/services/auth'

describe('mots de passe', () => {
  it('vérifie le bon mot de passe et refuse les autres', async () => {
    const hash = await hashPassword('motdepasse')

    expect(await verifyPassword('motdepasse', hash)).toBe(true)
    expect(await verifyPassword('motdepass', hash)).toBe(false)
  })

  it('sale chaque hash', async () => {
    expect(await hashPassword('motdepasse')).not.toBe(await hashPassword('motdepasse'))
  })
})
