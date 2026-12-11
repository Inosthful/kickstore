<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type Order } from '@/api/client'
import { useAuth } from '@/composables/useAuth'
import { formatDate, formatPrice, formatSize } from '@/utils/format'

const router = useRouter()
const auth = useAuth()
const user = auth.user

const orders = ref<Order[] | null>(null)
const ordersError = ref(false)

async function loadOrders() {
  ordersError.value = false
  try {
    orders.value = await api.listOrders()
  } catch {
    ordersError.value = true
  }
}

async function logout() {
  await auth.logout()
  router.replace({ name: 'catalog' })
}

const pairs = (order: Order) => order.items.reduce((n, item) => n + item.quantity, 0)

onMounted(loadOrders)
</script>

<template>
  <div v-if="user" class="account">
    <section class="card profile">
      <p class="eyebrow">Mon compte</p>
      <h1>{{ user.firstName }} {{ user.lastName }}</h1>
      <p class="muted">{{ user.email }}</p>
      <p class="muted">Client depuis le {{ formatDate(user.createdAt) }}</p>
      <button class="btn secondary" type="button" @click="logout">Se déconnecter</button>
    </section>

    <section class="card">
      <h2>Mes commandes</h2>

      <div v-if="ordersError" class="alert">
        Impossible de charger tes commandes.
        <button class="link" type="button" @click="loadOrders">Réessayer</button>
      </div>
      <div v-else-if="!orders" class="skeleton placeholder" />
      <p v-else-if="orders.length === 0" class="muted">
        Aucune commande pour l'instant. <RouterLink to="/" class="link">Voir le catalogue</RouterLink>
      </p>

      <ul v-else class="orders">
        <li v-for="order in orders" :key="order.id" class="order">
          <div class="head">
            <strong>Commande n°{{ order.id }}</strong>
            <span class="muted">{{ formatDate(order.createdAt) }}</span>
          </div>
          <ul class="items">
            <li v-for="item in order.items" :key="`${item.productId}:${item.size}`">
              {{ item.quantity }} × {{ item.name }} ({{ formatSize(item.size) }})
            </li>
          </ul>
          <div class="head">
            <span class="muted">{{ pairs(order) }} paire{{ pairs(order) > 1 ? 's' : '' }}</span>
            <strong>{{ formatPrice(order.total) }}</strong>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.account {
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 24px;
  align-items: start;
}

.card {
  display: grid;
  gap: 12px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.profile .btn {
  justify-self: start;
  margin-top: 8px;
}

h1 {
  font-size: 28px;
}

h2 {
  font-size: 20px;
}

.muted {
  color: var(--muted);
}

.placeholder {
  height: 120px;
}

.orders {
  display: grid;
  gap: 12px;
  list-style: none;
  padding: 0;
}

.order {
  display: grid;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.items {
  padding-left: 18px;
  font-size: 14px;
}

@media (max-width: 860px) {
  .account {
    grid-template-columns: 1fr;
  }
}
</style>
