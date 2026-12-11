import { expect, type Page } from '@playwright/test'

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
