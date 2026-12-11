import type { CookieOptions, RequestHandler, Response } from 'express'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { config } from './config'
import { HttpError } from './errors'
import { userForSession } from './services/auth'

export const SESSION_COOKIE = 'kickstore_session'
export const CSRF_COOKIE = 'kickstore_csrf'

const cookie = (maxAge?: number): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.production,
  path: '/',
  maxAge,
})

export const setSession = (res: Response, token: string) =>
  res.cookie(SESSION_COOKIE, token, cookie(config.sessionDays * 24 * 60 * 60 * 1000))

export const clearSession = (res: Response) => res.clearCookie(SESSION_COOKIE, cookie())

export const loadUser: RequestHandler = async (req, _res, next) => {
  const token = req.cookies[SESSION_COOKIE]
  if (token) req.user = await userForSession(token)
  next()
}

export const requireUser: RequestHandler = (req, _res, next) => {
  next(req.user ? undefined : new HttpError(401, 'UNAUTHORIZED', 'Connexion requise'))
}

// double submit : le jeton est dans un cookie httpOnly et le client le renvoie en en-tête.
// un autre site peut faire envoyer le cookie mais ne peut pas lire le jeton pour l'en-tête.
export const csrfToken: RequestHandler = (req, res) => {
  const token = req.cookies[CSRF_COOKIE] ?? randomBytes(32).toString('base64url')
  res.cookie(CSRF_COOKIE, token, cookie())
  res.json({ csrfToken: token })
}

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.includes(req.method)) return next()

  const expected = Buffer.from(req.cookies[CSRF_COOKIE] ?? '')
  const received = Buffer.from(req.get('X-CSRF-Token') ?? '')
  const valid = expected.length > 0 && expected.length === received.length && timingSafeEqual(expected, received)

  next(valid ? undefined : new HttpError(403, 'CSRF_INVALID', 'Jeton CSRF invalide'))
}
