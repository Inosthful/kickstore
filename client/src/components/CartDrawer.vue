<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCart } from '@/composables/useCart'
import { formatPrice, formatSize } from '@/utils/format'

const router = useRouter()
const {
  items,
  isOpen,
  validating,
  validationFailed,
  subtotal,
  discount,
  total,
  canCheckout,
  promo,
  promoCode,
  appliedCode,
  applyPromo,
  removePromo,
  lineFor,
  maxFor,
  setQuantity,
  remove,
  close,
} = useCart()

const code = ref(promoCode.value)

function checkout() {
  close()
  router.push({ name: 'checkout' })
}

const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="isOpen" class="overlay" @click.self="close()">
        <aside class="drawer" role="dialog" aria-modal="true" aria-label="Panier">
          <header>
            <h2>Panier</h2>
            <button class="close" type="button" aria-label="Fermer" @click="close()">✕</button>
          </header>

          <p v-if="items.length === 0" class="empty">Ton panier est vide.</p>

          <ul v-else class="lines">
            <li v-for="item in items" :key="`${item.productId}:${item.size}`" class="line">
              <div class="thumb"><img :src="item.image" alt="" /></div>
              <div class="info">
                <p class="name">{{ item.name }}</p>
                <p class="meta">Pointure {{ formatSize(item.size) }} · {{ formatPrice(item.unitPrice) }}</p>

                <p v-if="lineFor(item)?.status === 'unavailable'" class="issue">Cette paire n'est plus disponible.</p>
                <p v-else-if="lineFor(item)?.status === 'insufficient_stock'" class="issue">
                  {{ lineFor(item)!.stock === 0 ? 'Rupture de stock.' : `Plus que ${lineFor(item)!.stock} en stock.` }}
                  <button
                    v-if="lineFor(item)!.stock > 0"
                    type="button"
                    class="link"
                    @click="setQuantity(item, lineFor(item)!.stock)"
                  >
                    Ajuster
                  </button>
                </p>

                <div class="actions">
                  <div class="stepper">
                    <button
                      type="button"
                      aria-label="Moins"
                      :disabled="item.quantity <= 1"
                      @click="setQuantity(item, item.quantity - 1)"
                    >
                      −
                    </button>
                    <span>{{ item.quantity }}</span>
                    <button
                      type="button"
                      aria-label="Plus"
                      :disabled="item.quantity >= maxFor(item)"
                      @click="setQuantity(item, item.quantity + 1)"
                    >
                      +
                    </button>
                  </div>
                  <button type="button" class="link" @click="remove(item)">Retirer</button>
                </div>
              </div>
            </li>
          </ul>

          <footer v-if="items.length > 0">
            <div v-if="appliedCode" class="promo-applied">
              <span
                >Code <strong>{{ appliedCode }}</strong> appliqué (−{{ promo?.percent }} %)</span
              >
              <button
                type="button"
                class="link"
                @click="
                  removePromo()
                  code = ''
                "
              >
                Retirer
              </button>
            </div>
            <form v-else class="promo-form" @submit.prevent="applyPromo(code)">
              <input v-model="code" placeholder="Code promo" aria-label="Code promo" />
              <button type="submit" class="btn secondary" :disabled="!code.trim()">Appliquer</button>
            </form>
            <p v-if="promo?.status === 'invalid'" class="issue">Le code {{ promo.code }} n'existe pas.</p>
            <p v-else-if="promo?.status === 'expired'" class="issue">Le code {{ promo.code }} a expiré.</p>

            <template v-if="discount > 0">
              <div class="row">
                <span>Sous-total</span><span>{{ formatPrice(subtotal) }}</span>
              </div>
              <div class="row discount">
                <span>Remise</span><span>−{{ formatPrice(discount) }}</span>
              </div>
            </template>
            <div class="total">
              <span>Total</span>
              <strong>{{ formatPrice(total) }}</strong>
            </div>
            <p v-if="validationFailed" class="issue">Impossible de vérifier le panier pour le moment.</p>
            <p v-else-if="validating" class="hint">Vérification du stock…</p>
            <button type="button" class="btn" :disabled="!canCheckout" @click="checkout">Commander</button>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  justify-content: flex-end;
  background: rgb(0 0 0 / 40%);
}

.drawer {
  display: flex;
  flex-direction: column;
  width: min(420px, 100%);
  height: 100%;
  background: var(--surface);
  box-shadow: -8px 0 32px rgb(0 0 0 / 15%);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--line);
}

.close {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: var(--bg);
}

.empty {
  padding: 32px 24px;
  color: var(--muted);
}

.lines {
  flex: 1;
  overflow-y: auto;
  list-style: none;
  padding: 8px 24px;
}

.line {
  display: flex;
  gap: 14px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}

.thumb {
  flex: none;
  width: 84px;
  height: 84px;
  padding: 4px;
  background: radial-gradient(ellipse at 50% 60%, #fff 0%, var(--tile) 75%);
  border-radius: 10px;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.info {
  flex: 1;
  min-width: 0;
}

.name {
  font-weight: 600;
}

.meta {
  color: var(--muted);
  font-size: 14px;
}

.issue {
  margin-top: 6px;
  color: var(--danger);
  font-size: 14px;
}

.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
}

.stepper button {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  font-size: 18px;
}

.stepper span {
  min-width: 28px;
  text-align: center;
  font-weight: 600;
}

footer {
  display: block;
  padding: 20px 24px;
  border-top: 1px solid var(--line);
}

.promo-form {
  display: flex;
  gap: 8px;
}

.promo-form input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  text-transform: uppercase;
}

.promo-form .btn {
  width: auto;
}

.promo-applied {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
}

.row {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  color: var(--muted);
  font-size: 14px;
}

.row + .row {
  margin-top: 4px;
}

.row.discount {
  color: var(--ok);
}

.total {
  display: flex;
  justify-content: space-between;
  margin: 12px 0;
  font-size: 18px;
}

.hint {
  margin-bottom: 10px;
  color: var(--muted);
  font-size: 14px;
}

.btn {
  width: 100%;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: background 0.25s;
}

.drawer-enter-active .drawer,
.drawer-leave-active .drawer {
  transition: transform 0.25s ease;
}

.drawer-enter-from,
.drawer-leave-to {
  background: rgb(0 0 0 / 0%);
}

.drawer-enter-from .drawer,
.drawer-leave-to .drawer {
  transform: translateX(100%);
}
</style>
