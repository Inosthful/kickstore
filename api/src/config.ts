import { resolve } from 'node:path'

export const config = {
  port: Number(process.env.PORT ?? 3000),
  frontUrl: process.env.FRONT_URL ?? 'http://localhost:5173',
  openapiPath: resolve(import.meta.dirname, '../../openapi.yaml'),
  production: process.env.NODE_ENV === 'production',
  sessionDays: 7,
  loginAttempts: 5,
}
