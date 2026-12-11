import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CartLineInput } from '@/api/client'
import { dunk } from '../fixtures'

const { validateCart, push } = vi.hoisted(() => ({ validateCart: vi.fn(), push: vi.fn() }))
vi.mock('@/api/client', () => ({ api: { validateCart } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

function server(stock: number) {
  validateCart.mockImplementation(async (items: CartLineInput[], promoCode?: string) => {
    const lines = items.map((item) => ({
      ...item,
      name: 'Nike Dunk Low Panda',
      unitPrice: dunk.price,
      lineTotal: dunk.price * item.quantity,
      stock,
      status: stock >= item.quantity ? 'ok' : 'insufficient_stock',
    }))
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0)
    const discount = promoCode === 'KICK10' ? subtotal / 10 : 0
    return {
      items: lines,
      subtotal,
      discount,
      total: subtotal - discount,
      valid: lines.every((l) => l.status === 'ok'),
      promo: promoCode && {
        code: promoCode,
        status: promoCode === 'KICK10' ? 'applied' : promoCode === 'ETE20' ? 'expired' : 'invalid',
        percent: 10,
      },
    }
  })
}

async function open(quantity = 1) {
  vi.resetModules()
  const { useCart } = await import('@/composables/useCart')
  const { default: CartDrawer } = await import('@/components/CartDrawer.vue')
  const cart = useCart()
  for (let i = 0; i < quantity; i++) cart.add(dunk, 42)
  cart.open()
  const wrapper = mount(CartDrawer, { global: { stubs: { teleport: true } } })
  await cart.revalidate()
  await flushPromises()
  return { cart, wrapper }
}

const text = (s: string) => s.replace(/\s+/g, ' ')

beforeEach(() => {
  localStorage.clear()
  validateCart.mockReset()
  push.mockReset()
  server(10)
})

describe('CartDrawer', () => {
  it('indique un panier vide', async () => {
    const { wrapper } = await open(0)

    expect(wrapper.text()).toContain('Ton panier est vide.')
  })

  it('affiche les lignes et le total', async () => {
    const { wrapper } = await open(2)

    expect(wrapper.find('.name').text()).toBe('Nike Dunk Low Panda')
    expect(text(wrapper.find('.total strong').text())).toBe('240 €')
  })

  it("propose d'ajuster une quantité au stock restant", async () => {
    server(1)
    const { cart, wrapper } = await open(2)

    expect(wrapper.find('.issue').text()).toContain('Plus que 1 en stock.')
    expect(wrapper.find('.btn:not(.secondary)').attributes('disabled')).toBeDefined()

    await wrapper.find('.issue button').trigger('click')
    expect(cart.items.value[0].quantity).toBe(1)
  })

  it('change la quantité avec les boutons + et −', async () => {
    const { cart, wrapper } = await open(2)

    await wrapper.find('[aria-label="Moins"]').trigger('click')
    expect(cart.items.value[0].quantity).toBe(1)
    await wrapper.find('[aria-label="Plus"]').trigger('click')
    expect(cart.items.value[0].quantity).toBe(2)
  })

  it('retire une ligne', async () => {
    const { cart, wrapper } = await open()

    await wrapper.find('.actions .link').trigger('click')
    expect(cart.count.value).toBe(0)
  })

  it('applique puis retire un code promo', async () => {
    const { cart, wrapper } = await open()

    await wrapper.find('input').setValue('kick10')
    await wrapper.find('form').trigger('submit')
    await cart.revalidate()
    await flushPromises()

    expect(text(wrapper.find('.promo-applied').text())).toContain('Code KICK10 appliqué (−10 %)')
    expect(text(wrapper.find('.discount span:last-child').text())).toBe('−12 €')

    await wrapper.find('.promo-applied button').trigger('click')
    await flushPromises()
    expect(cart.promoCode.value).toBe('')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('')
  })

  it.each([
    ['NIMPORTE', "Le code NIMPORTE n'existe pas."],
    ['ETE20', 'Le code ETE20 a expiré.'],
  ])('explique pourquoi le code %s est refusé', async (code, message) => {
    const { cart, wrapper } = await open()

    cart.applyPromo(code)
    await cart.revalidate()
    await flushPromises()
    expect(wrapper.find('.issue').text()).toBe(message)
  })

  it('prévient quand le panier ne peut pas être vérifié', async () => {
    validateCart.mockRejectedValue(new Error('réseau'))
    const { wrapper } = await open()

    expect(wrapper.text()).toContain('Impossible de vérifier le panier pour le moment.')
  })

  it('ferme le panier et va à la livraison', async () => {
    const { cart, wrapper } = await open()

    await wrapper.find('.btn:not(.secondary)').trigger('click')
    expect(cart.isOpen.value).toBe(false)
    expect(push).toHaveBeenCalledWith({ name: 'checkout' })
  })

  it('se ferme avec Échap', async () => {
    const { cart } = await open()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(cart.isOpen.value).toBe(false)
  })
})
