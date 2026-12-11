import { createRouter, createWebHistory } from 'vue-router'
import { readLastOrder } from '@/composables/lastOrder'
import { useAuth } from '@/composables/useAuth'
import { useCart } from '@/composables/useCart'

async function guestOnly() {
  const { user, ready } = useAuth()
  await ready()
  return user.value ? { name: 'account' } : true
}

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to) => (to.hash ? { el: to.hash, behavior: 'smooth' } : { top: 0 }),
  routes: [
    { path: '/', name: 'catalog', component: () => import('@/views/CatalogView.vue') },
    { path: '/products/:id', name: 'product', component: () => import('@/views/ProductView.vue') },
    {
      path: '/checkout',
      name: 'checkout',
      component: () => import('@/views/CheckoutView.vue'),
      beforeEnter: () => (useCart().count.value > 0 ? true : { name: 'catalog' }),
    },
    {
      path: '/confirmation',
      name: 'confirmation',
      component: () => import('@/views/ConfirmationView.vue'),
      beforeEnter: () => (readLastOrder() ? true : { name: 'catalog' }),
    },
    {
      path: '/connexion',
      name: 'login',
      component: () => import('@/views/AuthView.vue'),
      props: { mode: 'login' },
      beforeEnter: guestOnly,
    },
    {
      path: '/inscription',
      name: 'register',
      component: () => import('@/views/AuthView.vue'),
      props: { mode: 'register' },
      beforeEnter: guestOnly,
    },
    {
      path: '/compte',
      name: 'account',
      component: () => import('@/views/AccountView.vue'),
      beforeEnter: async (to) => {
        const { user, ready } = useAuth()
        await ready()
        return user.value ? true : { name: 'login', query: { redirect: to.fullPath } }
      },
    },
    // page de réglage des modèles, en dev seulement
    ...(import.meta.env.DEV ? [{ path: '/lab', name: 'lab', component: () => import('@/views/LabView.vue') }] : []),
  ],
})
