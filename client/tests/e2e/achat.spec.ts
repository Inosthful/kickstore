import { expect, test, type Page } from '@playwright/test'

async function addDunkToCart(page: Page) {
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

test('commander une paire du catalogue à la confirmation', async ({ page }) => {
  const cart = await addDunkToCart(page)
  await cart.getByRole('button', { name: 'Commander' }).click()

  await page.getByLabel('Prénom').fill('Ada')
  await page.getByLabel('Nom', { exact: true }).fill('Lovelace')
  await page.getByLabel('Email').fill('ada@example.com')
  await page.getByLabel('Adresse').fill('1 rue des Sneakers')
  await page.getByLabel('Code postal').fill('75011')
  await page.getByLabel('Ville').fill('Paris')
  await page.getByRole('button', { name: /Confirmer la commande/ }).click()

  await expect(page.getByRole('heading', { name: 'Commande confirmée' })).toBeVisible()
  await expect(page.getByText('ada@example.com')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir le panier' })).not.toContainText(/\d/)
})

test('appliquer un code promo dans le panier', async ({ page }) => {
  const cart = await addDunkToCart(page)

  await cart.getByLabel('Code promo').fill('ete20')
  await cart.getByRole('button', { name: 'Appliquer' }).click()
  await expect(cart.getByText('Le code ETE20 a expiré.')).toBeVisible()

  await cart.getByLabel('Code promo').fill('kick10')
  await cart.getByRole('button', { name: 'Appliquer' }).click()
  await expect(cart.getByText(/Code KICK10 appliqué/)).toBeVisible()
  await expect(cart.getByText('Remise')).toBeVisible()
})

test('le panier est gardé après un rechargement', async ({ page }) => {
  await addDunkToCart(page)
  await page.reload()

  await expect(page.getByRole('button', { name: 'Ouvrir le panier' })).toContainText('1')
})

test('une paire en rupture ne peut pas être ajoutée', async ({ page }) => {
  await page.goto('/')
  await page
    .locator('#catalogue')
    .getByRole('link', { name: /SB Dunk Low Travis Scott/ })
    .click()

  await expect(page.getByText('Cette paire est en rupture de stock sur toutes les pointures.')).toBeVisible()
  await expect(page.getByRole('radio', { name: '42', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Choisis une pointure' })).toBeDisabled()
})
