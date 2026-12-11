import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SizePicker from '@/components/SizePicker.vue'

const sizes = [
  { size: 42, stock: 3 },
  { size: 42.5, stock: 0 },
]

describe('SizePicker', () => {
  it('affiche un squelette pendant le chargement', () => {
    const wrapper = mount(SizePicker, { props: { sizes: null, loading: true, modelValue: null } })

    expect(wrapper.findAll('.skeleton')).toHaveLength(7)
    expect(wrapper.find('[role="radiogroup"]').attributes('aria-busy')).toBe('true')
  })

  it('grise les pointures en rupture', () => {
    const wrapper = mount(SizePicker, { props: { sizes, loading: false, modelValue: null } })
    const [ok, soldOut] = wrapper.findAll('button')

    expect(ok.text()).toBe('42')
    expect(ok.attributes('disabled')).toBeUndefined()
    expect(soldOut.text()).toBe('42,5')
    expect(soldOut.attributes('disabled')).toBeDefined()
    expect(soldOut.attributes('title')).toBe('Rupture de stock')
  })

  it('sélectionne la pointure cliquée', async () => {
    const wrapper = mount(SizePicker, { props: { sizes, loading: false, modelValue: null } })
    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[42]])
  })

  it('marque la pointure sélectionnée', () => {
    const wrapper = mount(SizePicker, { props: { sizes, loading: false, modelValue: 42 } })

    expect(wrapper.find('button').attributes('aria-checked')).toBe('true')
  })
})
