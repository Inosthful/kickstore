import { fileURLToPath } from 'node:url'

export const config = {
  port: Number(process.env.PORT ?? 3000),
  frontUrl: process.env.FRONT_URL ?? 'http://localhost:5173',
  // écrit avec new URL pour que Vercel repère le fichier et l'embarque dans la fonction
  openapiPath: fileURLToPath(new URL('../../openapi.yaml', import.meta.url)),
  production: process.env.NODE_ENV === 'production',
  // sur Vercel l'IP du client arrive dans X-Forwarded-For, utile pour la limite de tentatives
  behindProxy: !!process.env.VERCEL,
  sessionDays: 7,
  loginAttempts: 5,
}
