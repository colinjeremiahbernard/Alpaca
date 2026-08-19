import { useState } from 'react'
import { usePolling } from '../hooks/usePolling'
import { fetchWatchlists, fetchWatchlist, createWatchlist, deleteWatchlist, addToWatchlist } from '../api/client'
import type { Watchlist, WatchlistDetail } from '../types'

export function WatchlistPanel() {
  const [selected, setSelected]   = useState<string | null>(null)
  const [newName, setNewName]     = useState('')
  const [newSym, setNewSym]       = useState('')
  const [addSym, setAddSym]       = useState('')

  const { data: lists, refresh: refreshLists } = usePolling<Watchlist[]>(fetchWatchlists, [])
  const { data: detail, refresh: refreshDetail } = usePolling<WatchlistDetail>(
    () => fetchWatchlist(selected!),
    [selected],
    { enabled: !!selected },
  )

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    const syms = newSym.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
    try {
      await createWatchlist(newName.trim(), syms)
      setNewName('')
      setNewSym('')
      refreshLists()
    } catch (e) { alert(e instanceof Error ? e.message : e) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this watchlist?')) return
    try {
      await deleteWatchlist(id)
      if (selected === id) setSelected(null)
      refreshLists()
    } catch (e) { alert(e instanceof Error ? e.message : e) }
  }

  async function handleAddSym(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || !addSym.trim()) return
    try {
      await addToWatchlist(selected, addSym.trim().toUpperCase())
      setAddSym('')
      refreshDetail()
    } catch (e) { alert(e instanceof Error ? e.message : e) }
  }

  const watchlists = lists ?? []

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 16, alignItems: 'start' }}>
      {/* Sidebar list */}
      <div className="card" style={{ minHeight: 300 }}>
        <p className="card-title">Watchlists</p>

        {watchlists.length === 0 && (
          <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>No watchlists yet</p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 16 }}>
          {watchlists.map(wl => (
            <div
              key={wl.id}
              onClick={() => setSelected(wl.id)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 10px',
                borderRadius: 7,
                cursor: 'pointer',
                background: selected === wl.id ? 'var(--bg-hover)' : 'transparent',
                border: `1px solid ${selected === wl.id ? 'var(--border)' : 'transparent'}`,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: selected === wl.id ? 700 : 400, color: selected === wl.id ? 'var(--gold-bright)' : 'var(--text-primary)' }}>
                {wl.name}
              </span>
              <button
                className="btn btn-danger"
                style={{ fontSize: 10, padding: '2px 6px' }}
                onClick={e => { e.stopPropagation(); handleDelete(wl.id) }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        {/* Create new */}
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <input className="input" style={{ fontSize: 12 }} value={newName}
            onChange={e => setNewName(e.target.value)} placeholder="New watchlist name…" />
          <input className="input" style={{ fontSize: 12 }} value={newSym}
            onChange={e => setNewSym(e.target.value)} placeholder="AAPL, MSFT, BTC/USD…" />
          <button className="btn btn-gold" type="submit" style={{ justifyContent: 'center', fontSize: 12 }}>
            Create
          </button>
        </form>
      </div>

      {/* Detail panel */}
      <div className="card">
        {!selected ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
            Select a watchlist to view its assets
          </p>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <p className="card-title" style={{ marginBottom: 0 }}>
                {detail?.name ?? '…'}
                <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 8 }}>
                  ({detail?.assets?.length ?? 0} assets)
                </span>
              </p>
              <form onSubmit={handleAddSym} style={{ display: 'flex', gap: 6 }}>
                <input className="input" style={{ width: 120, fontSize: 12 }} value={addSym}
                  onChange={e => setAddSym(e.target.value)} placeholder="Add symbol…" />
                <button className="btn btn-primary" type="submit" style={{ fontSize: 12, padding: '6px 12px' }}>Add</button>
              </form>
            </div>

            {(detail?.assets ?? []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>Empty watchlist</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Name</th>
                      <th>Exchange</th>
                      <th>Class</th>
                      <th>Tradable</th>
                      <th>Fractionable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail?.assets?.map(a => (
                      <tr key={a.id}>
                        <td style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>{a.symbol}</td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{a.name ?? '—'}</td>
                        <td style={{ fontSize: 12 }}>{a.exchange}</td>
                        <td>
                          <span className="badge badge-neutral" style={{ fontSize: 10 }}>{a.class}</span>
                        </td>
                        <td>{a.tradable ? <span className="up">✓</span> : <span className="down">✗</span>}</td>
                        <td>{a.fractionable ? <span className="up">✓</span> : <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
