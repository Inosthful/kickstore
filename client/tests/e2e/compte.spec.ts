import type { Page } from '@playwright/test'
import { addDunkToCart, expect, test } from './helpers'

// compte créé par le seed
const demo = { email: 'demo@kickstore.fr', password: 'kickstore' }

async function login(page: Page, email = demo.email, password = demo.password) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

test('créer un compte et arriver sur son espace', async ({ page }) => {
  await page.goto('/inscription')
  await page.getByLabel('Prénom').fill('Grace')
  await page.getByLabel('Nom', { exact: true }).fill('Hopper')
  await page.getByLabel('Email').fill(`grace.${Date.now()}@example.com`)
  await page.getByLabel('Mot de passe').fill('motdepasse')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()

  await expect(page).toHaveURL('/compte')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grace Hopper')
  await expect(page.getByRole('banner').getByRole('link', { name: 'Grace' })).toBeVisible()
  await expect(page.getByText("Aucune commande pour l'instant.")).toBeVisible()
})

test('un mauvais mot de passe affiche une erreur', async ({ page }) => {
  await page.goto('/connexion')
  await login(page, demo.email, 'pas-le-bon')

  await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect')
  await expect(page).toHaveURL('/connexion')
})

test("l'espace client demande une connexion puis y revient", async ({ page }) => {
  await page.goto('/compte')
  await expect(page).toHaveURL(/\/connexion\?redirect=/)

  await login(page)
  await expect(page).toHaveURL('/compte')
  await expect(page.getByText(demo.email)).toBeVisible()
})

test('une commande passée connecté apparaît dans le compte', async ({ page }) => {
  await page.goto('/connexion')
  await login(page)
  await expect(page).toHaveURL('/compte')

  const cart = await addDunkToCart(page)
  await cart.getByRole('button', { name: 'Commander' }).click()

  await expect(page.getByLabel('Prénom')).toHaveValue('Ada')
  await expect(page.getByLabel('Email')).toHaveValue(demo.email)
  await page.getByLabel('Adresse').fill('1 rue des Sneakers')
  await page.getByLabel('Code postal').fill('75011')
  await page.getByLabel('Ville').fill('Paris')
  await page.getByRole('button', { name: /Confirmer la commande/ }).click()

  await page.getByRole('link', { name: 'Retrouver la commande dans mon compte' }).click()
  await expect(page.getByText(/Commande n°\d+/).first()).toBeVisible()
  await expect(page.getByText(/1 × Nike Dunk Low White Midnight Navy \(42\)/).first()).toBeVisible()
})

test('se déconnecter', async ({ page }) => {
  await page.goto('/connexion')
  await login(page)
  await page.getByRole('button', { name: 'Se déconnecter' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('banner').getByRole('link', { name: 'Connexion' })).toBeVisible()
  await page.goto('/compte')
  await expect(page).toHaveURL(/\/connexion/)
})

test('un prénom piégé est affiché comme du texte (XSS)', async ({ page }) => {
  const payload = '<img src=x onerror="window.xss=1">'

  await page.goto('/inscription')
  await page.getByLabel('Prénom').fill(payload)
  await page.getByLabel('Nom', { exact: true }).fill('Test')
  await page.getByLabel('Email').fill(`xss.${Date.now()}@example.com`)
  await page.getByLabel('Mot de passe').fill('motdepasse')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${payload} Test`)
  await expect(page.locator('h1 img')).toHaveCount(0)
  expect(await page.evaluate(() => (window as { xss?: number }).xss)).toBeUndefined()
})
