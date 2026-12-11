import { ref } from 'vue'
import { api, type LoginRequest, type RegisterRequest, type User } from '@/api/client'

const user = ref<User | null>(null)
let loaded: Promise<void> | undefined

async function fetchUser() {
  try {
    user.value = await api.me()
  } catch {
    user.value = null
  }
}

export function useAuth() {
  return {
    user,
    // une seule requête /me au chargement, même si plusieurs écrans attendent la réponse
    ready: () => (loaded ??= fetchUser()),
    async login(credentials: LoginRequest) {
      user.value = await api.login(credentials)
    },
    async register(account: RegisterRequest) {
      user.value = await api.register(account)
    },
    async logout() {
      await api.logout()
      user.value = null
    },
  }
}
