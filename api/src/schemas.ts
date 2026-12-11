import { z } from 'zod'

export const MAX_QUANTITY = 5

const text = z.string().trim().min(1, 'Champ requis')

const cartLine = z.object({
  productId: z.int().positive(),
  size: z.number().positive(),
  quantity: z.int().min(1).max(MAX_QUANTITY),
})

const lines = z.array(cartLine).min(1, 'Panier vide').max(20)

const promoCode = z.string().trim().toUpperCase().min(1).max(20).optional()

export const cartRequestSchema = z.object({ items: lines, promoCode })

export const orderRequestSchema = z.object({
  customer: z.object({
    firstName: text,
    lastName: text,
    email: z.email('Email invalide'),
  }),
  address: z.object({
    street: text,
    postalCode: z.string().regex(/^\d{5}$/, 'Code postal invalide'),
    city: text,
  }),
  items: lines,
  promoCode,
})

export type CartLineInput = z.infer<typeof cartLine>
export type OrderRequest = z.infer<typeof orderRequestSchema>

const email = z.string().trim().toLowerCase().pipe(z.email('Email invalide'))

export const registerSchema = z.object({
  email: email.pipe(z.string().max(254)),
  password: z.string().min(8, '8 caractères minimum').max(128),
  firstName: text.max(50),
  lastName: text.max(50),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Champ requis').max(128),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
