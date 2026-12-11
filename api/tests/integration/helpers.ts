import type { Express } from 'express'
import request from 'supertest'

// agent qui garde les cookies et renvoie le jeton CSRF à chaque requête, comme le client
export async function browser(app: Express) {
  const agent = request.agent(app)
  const { body } = await agent.get('/api/auth/csrf')
  return agent.set('X-CSRF-Token', body.csrfToken)
}
