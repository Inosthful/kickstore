import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ProductCard from '@/components/ProductCard.vue'
import { dunk } from '../fixtures'

describe('ProductCard', () => {
  it('affiche la paire et mène à sa fiche', () => {
    const wrapper = mount(ProductCard, {
      props: { product: dunk },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })

    expect(wrapper.find('h3').text()).toBe('Dunk Low')
    expect(wrapper.find('img').attributes('alt')).toBe('Nike Dunk Low Panda')
    expect(wrapper.find('.price').text().replace(/\s/g, ' ')).toBe('120 €')
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'product', params: { id: dunk.id } })
  })
})
