import { test as base, expect, type Page } from '@playwright/test'

// chaque test échoue si la CSP a bloqué quelque chose, dans la page ou dans un worker
// (Chromium le signale en warning ou en erreur non rattrapée, pas toujours en error)
export const test = base.extend({
  page: async ({ page }, use) => {
    const violations: string[] = []
    const check = (text: string) => text.includes('Content Security Policy') && violations.push(text)
    page.on('console', (message) => check(message.text()))
    page.on('pageerror', (error) => check(error.message))
    await use(page)
    expect(violations).toEqual([])
  },
})

export { expect }

export async function addDunkToCart(page: Page) {
  await page.goto('/')
  await page
    .locator('#catalogue')
    .getByRole('link', { name: /Dunk Low White Midnight Navy/ })
    .click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dunk Low')
  await page.getByRole('radio', { name: '42', exact: true }).click()
  await page.getByRole('button', { name: 'Ajouter au panier' }).click()

  const cart = page.getByRole('dialog', { name: 'Panier' })
  await expect(cart).toBeVisible()
  await expect(cart.getByRole('button', { name: 'Commander' })).toBeEnabled()
  return cart
}
