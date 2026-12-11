import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { dunk } from '../fixtures'

vi.mock('@/api/client', () => ({ api: { validateCart: vi.fn(() => new Promise(() => {})) } }))

describe('AppHeader', () => {
  it('affiche le nombre de paires et ouvre le panier', async () => {
    const { useCart } = await import('@/composables/useCart')
    const { default: AppHeader } = await import('@/components/AppHeader.vue')
    const cart = useCart()
    const wrapper = mount(AppHeader, { global: { stubs: { RouterLink: RouterLinkStub } } })

    expect(wrapper.find('.badge').exists()).toBe(false)

    cart.add(dunk, 42)
    cart.add(dunk, 43)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.badge').text()).toBe('2')

    await wrapper.find('button').trigger('click')
    expect(cart.isOpen.value).toBe(true)
  })
})
