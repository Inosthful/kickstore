import { describe, expect, it } from 'vitest'
import { displayName, toProduct } from '../../src/services/catalog'

const row = {
  id: 1,
  name: 'Dunk Low',
  brand: 'Nike',
  colorway: 'Panda',
  sku: 'DD1391-100',
  price: 12000,
  retailPrice: 11000,
  releaseDate: new Date('2021-03-10T00:00:00Z'),
  modelSlug: 'dunk-panda',
  modelAuthor: 'ShoesPlug',
  modelAuthorUrl: 'https://sketchfab.com/ShoesPlug',
  modelSource: 'https://sketchfab.com/3d-models/dunk',
  modelLicense: 'CC-BY-4.0',
}

describe('toProduct', () => {
  it('regroupe les champs du modèle 3D comme dans le contrat', () => {
    expect(toProduct(row).model).toEqual({
      url: '/models/dunk-panda.glb',
      image: '/models/dunk-panda.webp',
      author: 'ShoesPlug',
      authorUrl: 'https://sketchfab.com/ShoesPlug',
      source: 'https://sketchfab.com/3d-models/dunk',
      license: 'CC-BY-4.0',
    })
  })

  it("renvoie la date de sortie sans l'heure", () => {
    expect(toProduct(row).releaseDate).toBe('2021-03-10')
  })
})

describe('displayName', () => {
  it('assemble marque, modèle et coloris', () => {
    expect(displayName(row)).toBe('Nike Dunk Low Panda')
  })
})
