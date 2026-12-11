<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { useAuth } from '@/composables/useAuth'

const props = defineProps<{ mode: 'login' | 'register' }>()

const route = useRoute()
const router = useRouter()
const auth = useAuth()

const form = reactive({ firstName: '', lastName: '', email: '', password: '' })
const submitting = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const formError = ref<string | null>(null)

const isRegister = computed(() => props.mode === 'register')

// on ne suit que les chemins internes, pas une URL complète passée dans ?redirect=
const redirect = computed(() => {
  const target = route.query.redirect
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/compte'
})

async function submit() {
  submitting.value = true
  fieldErrors.value = {}
  formError.value = null

  try {
    if (isRegister.value) await auth.register({ ...form })
    else await auth.login({ email: form.email, password: form.password })
    router.replace(redirect.value)
  } catch (e) {
    if (!(e instanceof ApiError)) throw e

    if (e.status === 400) {
      fieldErrors.value = Object.fromEntries(e.issues.map((i) => [i.path, i.message]))
    } else if (e.status === 0) {
      formError.value = 'Le serveur est injoignable, réessaie dans un instant.'
    } else {
      formError.value = e.message
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="auth">
    <h1>{{ isRegister ? 'Créer un compte' : 'Connexion' }}</h1>

    <form class="form" @submit.prevent="submit">
      <div v-if="formError" class="alert" role="alert">{{ formError }}</div>

      <template v-if="isRegister">
        <label class="field">
          <span>Prénom</span>
          <input
            v-model.trim="form.firstName"
            autocomplete="given-name"
            :aria-invalid="!!fieldErrors.firstName"
            required
          />
          <small v-if="fieldErrors.firstName">{{ fieldErrors.firstName }}</small>
        </label>
        <label class="field">
          <span>Nom</span>
          <input
            v-model.trim="form.lastName"
            autocomplete="family-name"
            :aria-invalid="!!fieldErrors.lastName"
            required
          />
          <small v-if="fieldErrors.lastName">{{ fieldErrors.lastName }}</small>
        </label>
      </template>

      <label class="field">
        <span>Email</span>
        <input
          v-model.trim="form.email"
          type="email"
          autocomplete="email"
          :aria-invalid="!!fieldErrors.email"
          required
        />
        <small v-if="fieldErrors.email">{{ fieldErrors.email }}</small>
      </label>
      <label class="field">
        <span>Mot de passe</span>
        <input
          v-model="form.password"
          type="password"
          :autocomplete="isRegister ? 'new-password' : 'current-password'"
          :minlength="isRegister ? 8 : undefined"
          :aria-invalid="!!fieldErrors.password"
          required
        />
        <small v-if="fieldErrors.password">{{ fieldErrors.password }}</small>
      </label>

      <button class="btn" type="submit" :disabled="submitting">
        <span v-if="submitting" class="spinner" aria-hidden="true" />
        {{ isRegister ? 'Créer mon compte' : 'Se connecter' }}
      </button>
    </form>

    <p class="switch">
      <template v-if="isRegister">
        Déjà un compte ?
        <RouterLink :to="{ name: 'login', query: route.query }" class="link">Se connecter</RouterLink>
      </template>
      <template v-else>
        Pas encore de compte ?
        <RouterLink :to="{ name: 'register', query: route.query }" class="link">Créer un compte</RouterLink>
      </template>
    </p>
  </section>
</template>

<style scoped>
.auth {
  display: grid;
  gap: 20px;
  max-width: 420px;
  margin: 24px auto 0;
}

h1 {
  font-size: 30px;
}

.form {
  display: grid;
  gap: 16px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.switch {
  color: var(--muted);
  font-size: 14px;
  text-align: center;
}
</style>
