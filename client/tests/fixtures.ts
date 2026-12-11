import type { Product } from '@/api/client'

export const dunk: Product = {
  id: 8,
  name: 'Dunk Low',
  brand: 'Nike',
  colorway: 'Panda',
  sku: 'DD1391-100',
  price: 12000,
  retailPrice: 11000,
  releaseDate: '2021-03-10',
  model: {
    url: '/models/dunk-panda.glb',
    image: '/models/dunk-panda.webp',
    author: 'ShoesPlug',
    authorUrl: 'https://sketchfab.com/ShoesPlug',
    source: 'https://sketchfab.com/3d-models/dunk',
    license: 'CC-BY-4.0',
  },
}
