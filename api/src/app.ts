import { readFileSync } from 'node:fs'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import swaggerUi from 'swagger-ui-express'
import { parse as parseYaml } from 'yaml'
import { config } from './config'
import { errorHandler, notFound } from './errors'
import { authRouter } from './routes/auth'
import { cartRouter } from './routes/cart'
import { ordersRouter } from './routes/orders'
import { productsRouter } from './routes/products'
import { csrfProtection, loadUser } from './session'

export function createApp() {
  const app = express()
  if (config.behindProxy) app.set('trust proxy', 1)

  app.use(helmet())
  app.use(cors({ origin: config.frontUrl, credentials: true }))
  app.use(express.json())
  app.use(cookieParser())

  const spec = parseYaml(readFileSync(config.openapiPath, 'utf8'))
  app.get('/', (_req, res) => res.redirect('/docs'))
  app.get('/openapi.yaml', (_req, res) => res.sendFile(config.openapiPath))
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'KickStore API' }))

  app.use('/api', csrfProtection, loadUser)
  app.use('/api/auth', authRouter())
  app.use('/api/products', productsRouter)
  app.use('/api/cart', cartRouter)
  app.use('/api/orders', ordersRouter)

  app.use((_req, _res, next) => next(notFound('Route introuvable')))
  app.use(errorHandler)

  return app
}
