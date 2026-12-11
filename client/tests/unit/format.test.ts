import { describe, expect, it } from 'vitest'
import { formatDate, formatDollars, formatPrice, formatSize } from '@/utils/format'

// Intl met une espace insécable avant le symbole
const clean = (s: string) => s.replace(/\s/g, ' ')

describe('format', () => {
  it('affiche un prix en euros à partir des centimes', () => {
    expect(clean(formatPrice(53100))).toBe('531 €')
  })

  it('affiche le prix retail en dollars', () => {
    expect(clean(formatDollars(21500))).toBe('215 $US')
  })

  it('écrit les demi-pointures avec une virgule', () => {
    expect(formatSize(42.5)).toBe('42,5')
    expect(formatSize(42)).toBe('42')
  })

  it('écrit la date de sortie en toutes lettres', () => {
    expect(formatDate('2021-03-10')).toBe('10 mars 2021')
  })
})
