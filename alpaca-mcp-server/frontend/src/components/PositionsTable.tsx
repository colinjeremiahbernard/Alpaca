import { usePolling } from '../hooks/usePolling'
import { fetchPositions, closePosition } from '../api/client'
import type { Position } from '../types'

function fmt(v: string) {
  return parseFloat(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtPct(v: string) {
  const n = parseFloat(v) * 100
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%'
}

export function PositionsTable() {
  const { data, error, loading, refresh } = usePolling<Position[]>(fetchPositions, [])

  async function handleClose(sym: string) {
    if (!confirm(`Close entire position in ${sym}?`)) return
    try {
      await closePosition(sym)
      refresh()
    } catch (e) {
      alert(`Error: ${e instanceof Error ? e.message : e}`)
    }
  }

  if (loading) return <div className="card"><p style={{ color: 'var(--text-muted)' }}>Loading positions…</p></div>
  if (error)   return <div className="card"><p style={{ color: 'var(--down)' }}>Error: {error}</p></div>

  const positions = data ?? []

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <p className="card-title" style={{ marginBottom: 0 }}>Open Positions ({positions.length})</p>
        <button className="btn btn-secondary" style={{ fontSize: 11, padding: '4px 10px' }} onClick={refresh}>
          Refresh
        </button>
      </div>

      {positions.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>No open positions</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Side</th>
                <th>Qty</th>
                <th>Avg Entry</th>
                <th>Current</th>
                <th>Market Val</th>
                <th>Unreal P&L</th>
                <th>Day Change</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {positions.map(p => {
                const pl = parseFloat(p.unrealized_pl)
                const plClass = pl >= 0 ? 'up' : 'down'
                const dayChange = parseFloat(p.change_today) * 100
                const dayClass = dayChange >= 0 ? 'up' : 'down'
                return (
                  <tr key={p.asset_id}>
                    <td>
                      <span style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>{p.symbol}</span>
                      <br />
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{p.asset_class}</span>
                    </td>
                    <td>
                      <span className={`tag ${p.side === 'long' ? 'badge-up' : 'badge-down'}`}>
                        {p.side}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.qty}</td>
                    <td>${fmt(p.avg_entry_price)}</td>
                    <td style={{ fontWeight: 600 }}>${fmt(p.current_price)}</td>
                    <td>${fmt(p.market_value)}</td>
                    <td className={plClass} style={{ fontWeight: 600 }}>
                      {pl >= 0 ? '+' : ''}${fmt(p.unrealized_pl)}
                      <br />
                      <span style={{ fontSize: 11 }}>{fmtPct(p.unrealized_plpc)}</span>
                    </td>
                    <td className={dayClass}>
                      {dayChange >= 0 ? '+' : ''}{dayChange.toFixed(2)}%
                    </td>
                    <td>
                      <button
                        className="btn btn-danger"
                        style={{ fontSize: 11, padding: '3px 8px' }}
                        onClick={() => handleClose(p.symbol)}
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
