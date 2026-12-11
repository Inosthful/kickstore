import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { prisma } from '../../src/db'
import { browser } from './helpers'

const app = createApp()
const ada = { email: 'Ada@Example.com', password: 'motdepasse', firstName: 'Ada', lastName: 'Lovelace' }

const sessionCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('kickstore_session='))

beforeEach(async () => {
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.user.deleteMany()
})

describe('inscription', () => {
  it('crée le compte, connecte le client et ne renvoie jamais le mot de passe', async () => {
    const http = await browser(app)
    const res = await http.post('/api/auth/register').send(ada)

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' })
    expect(res.body.passwordHash).toBeUndefined()
    expect(sessionCookie(res)).toMatch(/HttpOnly/)
    expect(sessionCookie(res)).toMatch(/SameSite=Lax/)

    const me = await http.get('/api/auth/me')
    expect(me.body.email).toBe('ada@example.com')
  })

  it('stocke un hash et pas le mot de passe', async () => {
    await (await browser(app)).post('/api/auth/register').send(ada)

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } })
    expect(user.passwordHash).not.toContain('motdepasse')
  })

  it('refuse un email déjà utilisé, quelle que soit la casse', async () => {
    await (await browser(app)).post('/api/auth/register').send(ada)
    const res = await (await browser(app)).post('/api/auth/register').send({ ...ada, email: 'ADA@example.com' })

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('EMAIL_TAKEN')
  })

  it('refuse un mot de passe trop court et un email invalide', async () => {
    const res = await (await browser(app)).post('/api/auth/register').send({ ...ada, email: 'ada', password: 'court' })

    expect(res.status).toBe(400)
    expect(res.body.issues.map((i: { path: string }) => i.path)).toEqual(['email', 'password'])
  })
})

describe('connexion', () => {
  beforeEach(async () => {
    await (await browser(app)).post('/api/auth/register').send(ada)
  })

  it('pose un cookie de session avec les bons identifiants', async () => {
    const http = await browser(app)
    const res = await http.post('/api/auth/login').send({ email: 'ada@example.com', password: 'motdepasse' })

    expect(res.status).toBe(200)
    expect(res.body.firstName).toBe('Ada')
    expect(sessionCookie(res)).toBeDefined()
    expect((await http.get('/api/auth/me')).status).toBe(200)
  })

  it('renvoie la même erreur pour un mauvais mot de passe ou un email inconnu', async () => {
    const http = await browser(app)
    const wrongPassword = await http.post('/api/auth/login').send({ email: 'ada@example.com', password: 'nimporte' })
    const unknown = await http.post('/api/auth/login').send({ email: 'bob@example.com', password: 'motdepasse' })

    expect(wrongPassword.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrongPassword.body).toEqual(unknown.body)
    expect(sessionCookie(wrongPassword)).toBeUndefined()
  })

  it('bloque après 5 tentatives ratées', async () => {
    const http = await browser(createApp())
    const attempt = () => http.post('/api/auth/login').send({ email: 'ada@example.com', password: 'nimporte' })

    for (let i = 0; i < 5; i++) expect((await attempt()).status).toBe(401)
    const blocked = await attempt()

    expect(blocked.status).toBe(429)
    expect(blocked.body.code).toBe('TOO_MANY_REQUESTS')
  })
})

describe('session', () => {
  it('renvoie 401 sans session ou avec un cookie inventé', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401)

    const forged = await request(app).get('/api/auth/me').set('Cookie', 'kickstore_session=invente')
    expect(forged.status).toBe(401)
    expect(forged.body.code).toBe('UNAUTHORIZED')
  })

  it('ne stocke que le hash du jeton de session', async () => {
    const res = await (await browser(app)).post('/api/auth/register').send(ada)
    const token = sessionCookie(res)!.split(';')[0].split('=')[1]

    const sessions = await prisma.session.findMany()
    expect(sessions).toHaveLength(1)
    expect(sessions[0].id).not.toBe(token)
  })

  it('refuse une session expirée', async () => {
    const http = await browser(app)
    await http.post('/api/auth/register').send(ada)
    await prisma.session.updateMany({ data: { expiresAt: new Date('2020-01-01') } })

    expect((await http.get('/api/auth/me')).status).toBe(401)
    expect(await prisma.session.count()).toBe(0)
  })

  it('supprime la session à la déconnexion', async () => {
    const http = await browser(app)
    await http.post('/api/auth/register').send(ada)
    const res = await http.post('/api/auth/logout')

    expect(res.status).toBe(204)
    expect(sessionCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/)
    expect(await prisma.session.count()).toBe(0)
    expect((await http.get('/api/auth/me')).status).toBe(401)
  })
})

describe('protection CSRF', () => {
  it('refuse une requête POST sans jeton', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ada@example.com', password: 'motdepasse' })

    expect(res.status).toBe(403)
    expect(res.body.code).toBe('CSRF_INVALID')
  })

  it('refuse un jeton qui ne correspond pas au cookie', async () => {
    const http = await browser(app)
    const res = await http.post('/api/auth/logout').set('X-CSRF-Token', 'autre-jeton')

    expect(res.status).toBe(403)
  })

  it('garde le même jeton tant que le cookie existe', async () => {
    const agent = request.agent(app)
    const first = await agent.get('/api/auth/csrf')
    const second = await agent.get('/api/auth/csrf')

    expect(second.body.csrfToken).toBe(first.body.csrfToken)
    expect(first.headers['set-cookie'][0]).toMatch(/kickstore_csrf=.*HttpOnly/)
  })
})

describe('commandes du compte', () => {
  const order = {
    customer: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
    address: { street: '1 rue des Sneakers', postalCode: '75011', city: 'Paris' },
  }

  beforeEach(async () => {
    await prisma.stock.deleteMany()
    await prisma.product.deleteMany()
  })

  async function product() {
    return prisma.product.create({
      data: {
        name: 'Dunk Low',
        brand: 'Nike',
        colorway: 'Panda',
        sku: 'TEST-001',
        price: 10000,
        retailPrice: 10000,
        releaseDate: new Date('2024-01-01'),
        modelSlug: 'test',
        modelAuthor: 'Test',
        modelAuthorUrl: 'https://example.com',
        modelSource: 'https://example.com/test',
        modelLicense: 'CC-BY-4.0',
        stocks: { create: [{ size: 42, quantity: 10 }] },
      },
    })
  }

  it('rattache la commande au client connecté et ne montre que les siennes', async () => {
    const { id } = await product()
    const items = [{ productId: id, size: 42, quantity: 1 }]

    const adaHttp = await browser(app)
    await adaHttp.post('/api/auth/register').send(ada)
    const first = await adaHttp.post('/api/orders').send({ ...order, items })
    const second = await adaHttp.post('/api/orders').send({ ...order, items })

    const guest = await browser(app)
    await guest.post('/api/orders').send({ ...order, items })

    const res = await adaHttp.get('/api/orders')
    expect(res.status).toBe(200)
    expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([second.body.id, first.body.id])
  })

  it('demande une connexion pour voir ses commandes', async () => {
    const res = await request(app).get('/api/orders')

    expect(res.status).toBe(401)
  })
})

describe('en-têtes de sécurité', () => {
  it('ajoute les en-têtes de helmet', async () => {
    const res = await request(app).get('/api/products')

    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['content-security-policy']).toContain("default-src 'self'")
    expect(res.headers['x-powered-by']).toBeUndefined()
  })

  it('autorise le front avec ses cookies et refuse les autres origines', async () => {
    const front = await request(app).options('/api/orders').set('Origin', 'http://localhost:5173')
    const other = await request(app).options('/api/orders').set('Origin', 'https://pirate.example')

    expect(front.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(front.headers['access-control-allow-credentials']).toBe('true')
    expect(other.headers['access-control-allow-origin']).not.toBe('https://pirate.example')
  })
})
