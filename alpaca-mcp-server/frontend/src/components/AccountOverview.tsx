import { usePolling } from '../hooks/usePolling'
import { fetchAccount } from '../api/client'
import type { Account } from '../types'

function Stat({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        {label}
      </span>
      <span style={{ fontSize: 20, fontWeight: 700 }} className={cls}>
        {value}
      </span>
    </div>
  )
}

function fmt(v: string | undefined | null) {
  if (!v) return '$0.00'
  return '$' + parseFloat(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function AccountOverview() {
  const { data, error, loading } = usePolling<Account>(fetchAccount, [])

  if (loading) return <div className="card"><p style={{ color: 'var(--text-muted)' }}>Loading account…</p></div>
  if (error)   return <div className="card"><p style={{ color: 'var(--down)' }}>Error: {error}</p></div>
  if (!data)   return null

  const equity     = parseFloat(data.equity)
  const lastEquity = parseFloat(data.last_equity)
  const pl         = equity - lastEquity
  const plPct      = lastEquity > 0 ? (pl / lastEquity) * 100 : 0
  const plClass    = pl >= 0 ? 'up' : 'down'

  return (
    <div className="card">
      <p className="card-title">Account Overview</p>

      {/* Status badges */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <span className={`badge ${data.status === 'ACTIVE' ? 'badge-up' : 'badge-neutral'}`}>
          {data.status}
        </span>
        {data.crypto_status && (
          <span className="badge badge-neutral">Crypto: {data.crypto_status}</span>
        )}
        {data.pattern_day_trader && <span className="badge badge-down">PDT</span>}
        {data.trading_blocked && <span className="badge badge-down">TRADING BLOCKED</span>}
        <span className="badge badge-neutral">x{data.multiplier} margin</span>
        {data.options_approved_level != null && (
          <span className="badge badge-neutral">Options L{data.options_approved_level}</span>
        )}
      </div>

      {/* Primary stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: 20,
        marginBottom: 16,
      }}>
        <Stat label="Portfolio Value" value={fmt(data.portfolio_value)} />
        <Stat label="Equity"         value={fmt(data.equity)} />
        <Stat
          label="Day P&L"
          value={`${pl >= 0 ? '+' : ''}${fmt(String(pl.toFixed(2)))} (${plPct.toFixed(2)}%)`}
          cls={plClass}
        />
        <Stat label="Cash"           value={fmt(data.cash)} />
        <Stat label="Buying Power"   value={fmt(data.buying_power)} />
        {data.daytrade_count != null && (
          <Stat label="Day Trades" value={String(data.daytrade_count)} />
        )}
      </div>

      {/* Secondary stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: 12,
        padding: '12px 0',
        borderTop: '1px solid var(--border-subtle)',
      }}>
        {[
          ['Long Market Value',    fmt(data.long_market_value)],
          ['Short Market Value',   fmt(data.short_market_value)],
          ['RegT Buying Power',    fmt(data.regt_buying_power)],
          data.daytrading_buying_power ? ['Day-Trade BP', fmt(data.daytrading_buying_power)] : null,
          data.options_buying_power    ? ['Options BP',   fmt(data.options_buying_power)]    : null,
          data.effective_buying_power  ? ['Effective BP', fmt(data.effective_buying_power)]  : null,
        ]
          .filter(Boolean)
          .map(item => {
            const [label, val] = item as [string, string]
            return (
              <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{label}</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{val}</span>
              </div>
            )
          })}
      </div>
    </div>
  )
}
