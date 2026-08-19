export interface Account {
  id: string
  account_number?: string
  status: string
  crypto_status?: string
  currency: string
  buying_power: string
  effective_buying_power?: string
  non_marginable_buying_power?: string
  options_buying_power?: string
  cash: string
  portfolio_value: string
  equity: string
  last_equity: string
  long_market_value: string
  short_market_value: string
  position_market_value?: string
  initial_margin: string
  maintenance_margin: string
  daytrade_count?: number
  pattern_day_trader?: boolean
  trading_blocked: boolean
  multiplier: string
  shorting_enabled: boolean
  sma: string
  daytrading_buying_power?: string
  regt_buying_power: string
  options_approved_level?: number
  options_trading_level?: number
  accrued_fees?: string
  created_at?: string
}

export interface Position {
  asset_id: string
  symbol: string
  exchange: string
  asset_class: string
  avg_entry_price: string
  qty: string
  side: string
  market_value: string
  cost_basis: string
  unrealized_pl: string
  unrealized_plpc: string
  unrealized_intraday_pl: string
  unrealized_intraday_plpc: string
  current_price: string
  lastday_price: string
  change_today: string
}

export interface Order {
  id: string
  client_order_id: string
  created_at: string
  updated_at?: string
  submitted_at?: string
  filled_at?: string
  symbol: string
  asset_class: string
  qty?: string
  notional?: string
  filled_qty: string
  order_type: string
  side: string
  time_in_force: string
  limit_price?: string
  stop_price?: string
  filled_avg_price?: string
  status: string
  extended_hours: boolean
}

export interface Bar {
  t: string
  o: number
  h: number
  l: number
  c: number
  v: number
  vw?: number
}

export interface BarsResponse {
  bars: Bar[]
  symbol?: string
}

export interface Asset {
  id: string
  class: string
  exchange: string
  symbol: string
  name?: string
  status: string
  tradable: boolean
  marginable: boolean
  shortable: boolean
  fractionable: boolean
}

export interface Watchlist {
  id: string
  name: string
  account_id: string
  created_at: string
  updated_at: string
}

export interface WatchlistDetail extends Watchlist {
  assets?: Asset[]
}

export interface PortfolioHistory {
  timestamp: number[]
  equity: number[]
  profit_loss: number[]
  profit_loss_pct: number[]
  base_value: number
  timeframe: string
}

export type Theme = 'dark' | 'light'
export type NavSection = 'overview' | 'positions' | 'orders' | 'chart' | 'order-entry' | 'watchlists' | 'options'
