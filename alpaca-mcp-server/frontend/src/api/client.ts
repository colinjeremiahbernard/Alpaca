import type {
  Account, Position, Order, BarsResponse,
  Asset, Watchlist, WatchlistDetail, PortfolioHistory,
} from '../types'

const BASE = '/api'

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText })) as { error?: string }
    throw new Error(err.error ?? res.statusText)
  }
  return res.json() as Promise<T>
}

// Account
export const fetchAccount = (): Promise<Account> =>
  req<Account>('/account')

export const fetchPortfolioHistory = (period = '1M', timeframe = '1D'): Promise<PortfolioHistory> =>
  req<PortfolioHistory>(`/account/portfolio-history?period=${period}&timeframe=${timeframe}`)

// Positions
export const fetchPositions = (): Promise<Position[]> =>
  req<Position[]>('/positions')

export const fetchPosition = (sym: string): Promise<Position> =>
  req<Position>(`/positions/${sym}`)

export const closePosition = (sym: string, qty?: string, pct?: string): Promise<Order> => {
  const p = new URLSearchParams()
  if (qty) p.set('qty', qty)
  if (pct) p.set('percentage', pct)
  return req<Order>(`/positions/${sym}?${p}`, { method: 'DELETE' })
}

// Orders
export const fetchOrders = (status = 'open', limit = 50): Promise<Order[]> =>
  req<Order[]>(`/orders?status=${status}&limit=${limit}`)

export const fetchOrder = (id: string): Promise<Order> =>
  req<Order>(`/orders/${id}`)

export const placeOrder = (body: unknown): Promise<Order> =>
  req<Order>('/orders', { method: 'POST', body: JSON.stringify(body) })

export const cancelOrder = (id: string): Promise<{ cancelled: string }> =>
  req<{ cancelled: string }>(`/orders/${id}`, { method: 'DELETE' })

export const cancelAllOrders = (): Promise<unknown[]> =>
  req<unknown[]>('/orders', { method: 'DELETE' })

// Assets
export const fetchAssets = (assetClass = 'us_equity'): Promise<Asset[]> =>
  req<Asset[]>(`/assets?asset_class=${assetClass}`)

export const fetchAsset = (sym: string): Promise<Asset> =>
  req<Asset>(`/assets/${sym}`)

// Market data — stocks
export const fetchStockQuote = (sym: string): Promise<unknown> =>
  req<unknown>(`/market/stocks/${sym}/quote`)

export const fetchStockTrade = (sym: string): Promise<unknown> =>
  req<unknown>(`/market/stocks/${sym}/trade`)

export const fetchStockBars = (sym: string, tf = '1Day', limit = 60): Promise<BarsResponse> =>
  req<BarsResponse>(`/market/stocks/${sym}/bars?timeframe=${tf}&limit=${limit}`)

// Crypto
export const fetchCryptoQuote = (sym: string): Promise<unknown> =>
  req<unknown>(`/market/crypto/${sym.replace('/', '-')}/quote`)

export const fetchCryptoBars = (sym: string, tf = '1Day', limit = 60): Promise<BarsResponse> =>
  req<BarsResponse>(`/market/crypto/${sym.replace('/', '-')}/bars?timeframe=${tf}&limit=${limit}`)

// Options
export const fetchOptionChain = (sym: string): Promise<Record<string, unknown> | null> =>
  req<Record<string, unknown> | null>(`/market/options/${sym}/chain`)

// Watchlists
export const fetchWatchlists = (): Promise<Watchlist[]> =>
  req<Watchlist[]>('/watchlists')

export const fetchWatchlist = (id: string): Promise<WatchlistDetail> =>
  req<WatchlistDetail>(`/watchlists/${id}`)

export const createWatchlist = (name: string, symbols: string[]): Promise<WatchlistDetail> =>
  req<WatchlistDetail>('/watchlists', { method: 'POST', body: JSON.stringify({ name, symbols }) })

export const deleteWatchlist = (id: string): Promise<{ deleted: string }> =>
  req<{ deleted: string }>(`/watchlists/${id}`, { method: 'DELETE' })

export const addToWatchlist = (id: string, symbol: string): Promise<WatchlistDetail> =>
  req<WatchlistDetail>(`/watchlists/${id}/assets`, { method: 'POST', body: JSON.stringify({ symbol }) })
