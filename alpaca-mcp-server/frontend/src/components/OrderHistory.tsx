import { useState } from 'react'
import { usePolling } from '../hooks/usePolling'
import { fetchOrders, cancelOrder } from '../api/client'
import type { Order } from '../types'

const STATUS_COLORS: Record<string, string> = {
  filled: 'badge-up',
  partially_filled: 'badge-neutral',
  new: 'badge-neutral',
  accepted: 'badge-neutral',
  pending_new: 'badge-neutral',
  canceled: 'badge-down',
  expired: 'badge-down',
  rejected: 'badge-down',
}

export function OrderHistory() {
  const [statusFilter, setStatusFilter] = useState('open')
  const { data, error, loading, refresh } = usePolling<Order[]>(
    () => fetchOrders(statusFilter, 100),
    [statusFilter],
  )

  async function handleCancel(id: string, sym: string) {
    if (!confirm(`Cancel order for ${sym}?`)) return
    try {
      await cancelOrder(id)
      refresh()
    } catch (e) {
      alert(`Error: ${e instanceof Error ? e.message : e}`)
    }
  }

  const orders = data ?? []

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <p className="card-title" style={{ marginBottom: 0 }}>Orders ({orders.length})</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            className="select"
            style={{ width: 120, padding: '4px 10px', fontSize: 12 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="all">All</option>
          </select>
          <button className="btn btn-secondary" style={{ fontSize: 11, padding: '4px 10px' }} onClick={refresh}>
            Refresh
          </button>
        </div>
      </div>

      {loading && <p style={{ color: 'var(--text-muted)' }}>Loading orders…</p>}
      {error   && <p style={{ color: 'var(--down)' }}>Error: {error}</p>}

      {!loading && orders.length === 0 && (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>No orders found</p>
      )}

      {orders.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Side</th>
                <th>Type</th>
                <th>Qty / Notional</th>
                <th>Limit</th>
                <th>Filled</th>
                <th>Status</th>
                <th>Submitted</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id}>
                  <td style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>{o.symbol}</td>
                  <td>
                    <span className={`tag ${o.side === 'buy' ? 'badge-up' : 'badge-down'}`}>
                      {o.side}
                    </span>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{o.order_type}</td>
                  <td>{o.qty ?? `$${o.notional}`}</td>
                  <td>{o.limit_price ? `$${o.limit_price}` : '—'}</td>
                  <td>
                    {o.filled_qty !== '0' ? (
                      <>
                        {o.filled_qty}
                        {o.filled_avg_price && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {' '}@ ${parseFloat(o.filled_avg_price).toFixed(2)}
                          </span>
                        )}
                      </>
                    ) : '—'}
                  </td>
                  <td>
                    <span className={`badge ${STATUS_COLORS[o.status] ?? 'badge-neutral'}`}>
                      {o.status}
                    </span>
                  </td>
                  <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {o.submitted_at ? new Date(o.submitted_at).toLocaleString() : '—'}
                  </td>
                  <td>
                    {(o.status === 'new' || o.status === 'accepted' || o.status === 'pending_new') && (
                      <button
                        className="btn btn-danger"
                        style={{ fontSize: 11, padding: '3px 8px' }}
                        onClick={() => handleCancel(o.id, o.symbol)}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
