import type {
  ApiErrorBody,
  CartLineInput,
  CartValidation,
  LoginRequest,
  Order,
  OrderRequest,
  Product,
  RegisterRequest,
  StockConflict,
  StockResponse,
  User,
} from '@kickstore/shared/types'

export type * from '@kickstore/shared/types'

type ErrorBody = Partial<ApiErrorBody>

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export class ApiError extends Error {
  readonly code: string
  readonly issues: NonNullable<ErrorBody['issues']>
  readonly conflicts: StockConflict[]

  constructor(
    readonly status: number,
    body: ErrorBody | null = null,
  ) {
    super(body?.message ?? 'Serveur injoignable')
    this.code = body?.code ?? 'NETWORK_ERROR'
    this.issues = body?.issues ?? []
    this.conflicts = body?.conflicts ?? []
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(baseUrl + path, { ...init, credentials: 'include' })
  } catch {
    throw new ApiError(0)
  }

  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body)
  return body as T
}

// le serveur pose le même jeton dans un cookie httpOnly, on le renvoie en en-tête sur chaque POST
let csrf: Promise<string> | undefined

function csrfToken() {
  csrf ??= request<{ csrfToken: string }>('/api/auth/csrf')
    .then((r) => r.csrfToken)
    .catch((e) => {
      csrf = undefined
      throw e
    })
  return csrf
}

async function post<T>(path: string, data?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const send = async () =>
    request<T>(path, {
      method: 'POST',
      headers: {
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
        'X-CSRF-Token': await csrfToken(),
        ...headers,
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    })

  try {
    return await send()
  } catch (e) {
    // cookie expiré entre-temps (navigateur fermé) : on reprend un jeton et on réessaie une fois
    if (!(e instanceof ApiError) || e.code !== 'CSRF_INVALID') throw e
    csrf = undefined
    return send()
  }
}

// en mode mock, ?prefer=409 dans l'URL force la réponse renvoyée par Prism,
// et un code promo fait renvoyer l'exemple « code-promo » du contrat
function mockPrefer(promoCode?: string): Record<string, string> {
  if (import.meta.env.VITE_MOCK !== 'true') return {}
  const code = new URLSearchParams(location.search).get('prefer')
  if (code) return { Prefer: `code=${code}` }
  return promoCode ? { Prefer: 'example=code-promo' } : {}
}

export const api = {
  listProducts: () => request<{ products: Product[] }>('/api/products').then((r) => r.products),
  getProduct: (id: number) => request<Product>(`/api/products/${id}`),
  getStock: (id: number) => request<StockResponse>(`/api/products/${id}/stock`).then((r) => r.sizes),
  validateCart: (items: CartLineInput[], promoCode?: string) =>
    post<CartValidation>('/api/cart/validate', { items, promoCode }, mockPrefer(promoCode)),
  createOrder: (order: OrderRequest) => post<Order>('/api/orders', order, mockPrefer(order.promoCode)),
  listOrders: () => request<{ orders: Order[] }>('/api/orders').then((r) => r.orders),
  me: () => request<User>('/api/auth/me'),
  login: (credentials: LoginRequest) => post<User>('/api/auth/login', credentials),
  register: (account: RegisterRequest) => post<User>('/api/auth/register', account),
  logout: () => post<void>('/api/auth/logout'),
}
