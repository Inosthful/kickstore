import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { config } from '../config'
import { HttpError, parse } from '../errors'
import { loginSchema, registerSchema } from '../schemas'
import { createSession, deleteSession, login, register, toUser } from '../services/auth'
import { clearSession, csrfToken, requireUser, SESSION_COOKIE, setSession } from '../session'

export function authRouter() {
  const router = Router()

  // seules les tentatives ratées comptent, par adresse IP
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.loginAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Trop de tentatives, réessaie dans quelques minutes')),
  })

  router.get('/csrf', csrfToken)

  router.post('/register', limiter, async (req, res) => {
    const user = await register(parse(registerSchema, req.body))
    setSession(res, await createSession(user.id))
    res.status(201).json(toUser(user))
  })

  router.post('/login', limiter, async (req, res) => {
    const user = await login(parse(loginSchema, req.body))
    setSession(res, await createSession(user.id))
    res.json(toUser(user))
  })

  router.post('/logout', async (req, res) => {
    const token = req.cookies[SESSION_COOKIE]
    if (token) await deleteSession(token)
    clearSession(res)
    res.status(204).end()
  })

  router.get('/me', requireUser, (req, res) => {
    res.json(toUser(req.user!))
  })

  return router
}
