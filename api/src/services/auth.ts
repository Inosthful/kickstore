import type { User as UserResponse } from '@kickstore/shared/types'
import { Prisma, type User } from '@prisma/client'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { config } from '../config'
import { prisma } from '../db'
import { HttpError } from '../errors'
import type { LoginInput, RegisterInput } from '../schemas'

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>
const DAY = 24 * 60 * 60 * 1000

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, 64)
  return `${salt.toString('base64url')}:${hash.toString('base64url')}`
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'base64url'))
  const candidate = await scryptAsync(password, salt, 64)
  return timingSafeEqual(candidate, hash)
}

// quand l'email n'existe pas on vérifie quand même un hash, pour répondre en autant de temps
const fakeHash = hashPassword(randomBytes(16).toString('hex'))

export const toUser = (user: User): UserResponse => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  createdAt: user.createdAt.toISOString(),
})

export async function register({ password, ...data }: RegisterInput) {
  try {
    return await prisma.user.create({ data: { ...data, passwordHash: await hashPassword(password) } })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new HttpError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet email')
    }
    throw e
  }
}

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email } })
  const valid = await verifyPassword(password, user?.passwordHash ?? (await fakeHash))
  if (!user || !valid) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email ou mot de passe incorrect')
  return user
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createSession(userId: number) {
  const token = randomBytes(32).toString('base64url')
  await prisma.session.create({
    data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + config.sessionDays * DAY) },
  })
  return token
}

export async function userForSession(token: string) {
  const session = await prisma.session.findUnique({ where: { id: hashToken(token) }, include: { user: true } })
  if (!session) return undefined
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } })
    return undefined
  }
  return session.user
}

export async function deleteSession(token: string) {
  await prisma.session.deleteMany({ where: { id: hashToken(token) } })
}
