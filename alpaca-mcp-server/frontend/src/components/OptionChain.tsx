import { useState } from 'react'
import { usePolling } from '../hooks/usePolling'
import { fetchOptionChain } from '../api/client'

interface GreekSnapshot {
  delta?: number
  gamma?: number
  theta?: number
  vega?: number
  iv?: number
}

interface OptionContract {
  symbol: string
  expiration_date?: string
  strike_price?: number
  type?: string
  bid?: number
  ask?: number
  close?: number
  volume?: number
  open_interest?: number
  greeks?: GreekSnapshot
  implied_volatility?: number
}



export function OptionChain() {
  const [symbol, setSymbol]     = useState('AAPL')
  const [inputSym, setInputSym] = useState('AAPL')
  const [typeFilter, setTypeFilter] = useState<'call' | 'put' | 'all'>('call')

  const { data, error, loading } = usePolling<Record<string, unknown> | null>(
    () => fetchOptionChain(symbol),
    [symbol],
    { interval: 10000 },
  )

  const contracts: OptionContract[] = data
    ? Object.entries(data).map(([sym, v]) => ({
        symbol: sym,
        ...(v as Omit<OptionContract, 'symbol'>),
      }))
    : []

  const filtered = contracts.filter(c => {
    if (typeFilter === 'all') return true
    return c.type?.toLowerCase() === typeFilter
  })

  // Group by expiry
  const byExpiry = filtered.reduce<Record<string, OptionContract[]>>((acc, c) => {
    const exp = c.expiration_date ?? 'Unknown'
    ;(acc[exp] = acc[exp] ?? []).push(c)
    return acc
  }, {})

  const expiries = Object.keys(byExpiry).sort()

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <p className="card-title" style={{ marginBottom: 0 }}>
          Options Chain — <span style={{ color: 'var(--gold-bright)' }}>{symbol}</span>
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form onSubmit={e => { e.preventDefault(); setSymbol(inputSym.toUpperCase()) }} style={{ display: 'flex', gap: 6 }}>
            <input className="input" style={{ width: 90 }} value={inputSym}
              onChange={e => setInputSym(e.target.value)} placeholder="Symbol…" />
            <button className="btn btn-gold" type="submit" style={{ padding: '6px 12px', fontSize: 12 }}>Go</button>
          </form>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['call', 'put', 'all'] as const).map(t => (
              <button key={t} onClick={() => setTypeFilter(t)}
                style={{
                  padding: '4px 10px', borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: typeFilter === t ? 'var(--green-dim)' : 'var(--bg-input)',
                  color: typeFilter === t ? 'var(--green-bright)' : 'var(--text-muted)',
                  cursor: 'pointer', fontSize: 11, fontWeight: 600, textTransform: 'capitalize',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>Loading options…</p>}
      {error   && <p style={{ color: 'var(--down)', textAlign: 'center', padding: '20px 0' }}>Error: {error}</p>}

      {!loading && filtered.length === 0 && !error && (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
          No contracts found (options may require an approved account)
        </p>
      )}

      {expiries.map(exp => (
        <div key={exp} style={{ marginBottom: 24 }}>
          <div style={{ padding: '6px 10px', background: 'var(--bg-hover)', borderRadius: 6, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold-mid)' }}>Expiry: {exp}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({byExpiry[exp].length} contracts)</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>Type</th>
                  <th>Strike</th>
                  <th>Bid</th>
                  <th>Ask</th>
                  <th>Volume</th>
                  <th>OI</th>
                  <th>IV</th>
                  <th>Delta</th>
                  <th>Gamma</th>
                  <th>Theta</th>
                  <th>Vega</th>
                </tr>
              </thead>
              <tbody>
                {byExpiry[exp]
                  .sort((a, b) => (a.strike_price ?? 0) - (b.strike_price ?? 0))
                  .map(c => {
                    const isCall = c.type?.toLowerCase() === 'call'
                    return (
                      <tr key={c.symbol}>
                        <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.symbol}</td>
                        <td>
                          <span className={`tag ${isCall ? 'badge-up' : 'badge-down'}`}>
                            {c.type?.toUpperCase() ?? '—'}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>${c.strike_price?.toFixed(2) ?? '—'}</td>
                        <td>${c.bid?.toFixed(2) ?? '—'}</td>
                        <td>${c.ask?.toFixed(2) ?? '—'}</td>
                        <td>{c.volume?.toLocaleString() ?? '—'}</td>
                        <td>{c.open_interest?.toLocaleString() ?? '—'}</td>
                        <td>{c.implied_volatility != null ? `${(c.implied_volatility * 100).toFixed(1)}%` : '—'}</td>
                        <td style={{ color: 'var(--green-mid)' }}>{c.greeks?.delta?.toFixed(3) ?? '—'}</td>
                        <td>{c.greeks?.gamma?.toFixed(4) ?? '—'}</td>
                        <td style={{ color: 'var(--down)' }}>{c.greeks?.theta?.toFixed(3) ?? '—'}</td>
                        <td style={{ color: 'var(--gold-mid)' }}>{c.greeks?.vega?.toFixed(3) ?? '—'}</td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
