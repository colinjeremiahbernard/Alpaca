import { useState } from 'react'
import { placeOrder } from '../api/client'

type OrderType = 'market' | 'limit' | 'stop' | 'stop_limit' | 'trailing_stop'
type Side = 'buy' | 'sell'
type TIF = 'day' | 'gtc' | 'ioc' | 'fok'

export function OrderEntry({ onOrderPlaced }: { onOrderPlaced?: () => void }) {
  const [symbol, setSymbol]       = useState('')
  const [side, setSide]           = useState<Side>('buy')
  const [orderType, setOrderType] = useState<OrderType>('market')
  const [qty, setQty]             = useState('')
  const [notional, setNotional]   = useState('')
  const [useNotional, setUseNotional] = useState(false)
  const [limitPrice, setLimitPrice]   = useState('')
  const [stopPrice, setStopPrice]     = useState('')
  const [trailPct, setTrailPct]       = useState('')
  const [tif, setTif]             = useState<TIF>('day')
  const [extHours, setExtHours]   = useState(false)
  const [tpPrice, setTpPrice]     = useState('')
  const [slStop, setSlStop]       = useState('')
  const [loading, setLoading]     = useState(false)
  const [result, setResult]       = useState<string | null>(null)
  const [isError, setIsError]     = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!symbol) return

    setLoading(true)
    setResult(null)

    const body: Record<string, unknown> = {
      symbol: symbol.toUpperCase(),
      side,
      order_type: orderType,
      time_in_force: tif,
    }

    if (useNotional) { body.notional = notional }
    else { body.qty = qty }

    if (orderType === 'limit' || orderType === 'stop_limit')  body.limit_price   = limitPrice
    if (orderType === 'stop'  || orderType === 'stop_limit')  body.stop_price    = stopPrice
    if (orderType === 'trailing_stop') body.trail_percent = trailPct
    if (extHours) body.extended_hours = true
    if (tpPrice)  body.take_profit_price     = tpPrice
    if (slStop)   body.stop_loss_stop_price  = slStop

    try {
      const order = await placeOrder(body) as { id: string; status: string }
      setResult(`Order placed: ${order.id} — ${order.status}`)
      setIsError(false)
      onOrderPlaced?.()
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e))
      setIsError(true)
    } finally {
      setLoading(false)
    }
  }

  const needsLimit = orderType === 'limit' || orderType === 'stop_limit'
  const needsStop  = orderType === 'stop'  || orderType === 'stop_limit'
  const needsTrail = orderType === 'trailing_stop'

  return (
    <div className="card">
      <p className="card-title">Place Order</p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* Symbol + Side */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Symbol</label>
            <input className="input" value={symbol} onChange={e => setSymbol(e.target.value)}
              placeholder="AAPL / BTC/USD / AAPL230616C00150000" required />
          </div>
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Side</label>
            <div style={{ display: 'flex', gap: 6, height: 36 }}>
              {(['buy', 'sell'] as Side[]).map(s => (
                <button
                  key={s} type="button"
                  onClick={() => setSide(s)}
                  className={`btn ${side === s ? (s === 'buy' ? 'btn-primary' : 'btn-danger') : 'btn-secondary'}`}
                  style={{ textTransform: 'capitalize', minWidth: 60 }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Order type + TIF */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Order Type</label>
            <select className="select" value={orderType} onChange={e => setOrderType(e.target.value as OrderType)}>
              <option value="market">Market</option>
              <option value="limit">Limit</option>
              <option value="stop">Stop</option>
              <option value="stop_limit">Stop Limit</option>
              <option value="trailing_stop">Trailing Stop</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Time in Force</label>
            <select className="select" value={tif} onChange={e => setTif(e.target.value as TIF)}>
              <option value="day">Day</option>
              <option value="gtc">GTC</option>
              <option value="ioc">IOC</option>
              <option value="fok">FOK</option>
            </select>
          </div>
        </div>

        {/* Qty / Notional */}
        <div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 6 }}>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Quantity</label>
            <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="checkbox" checked={useNotional} onChange={e => setUseNotional(e.target.checked)} />
              <span style={{ color: 'var(--gold-mid)' }}>Use Dollar Amount</span>
            </label>
          </div>
          {useNotional
            ? <input className="input" type="number" step="0.01" min="1" value={notional}
                onChange={e => setNotional(e.target.value)} placeholder="Dollar amount, e.g. 1000" />
            : <input className="input" type="number" step="any" min="0" value={qty}
                onChange={e => setQty(e.target.value)} placeholder="Shares / contracts / coins" />
          }
        </div>

        {/* Price fields */}
        {(needsLimit || needsStop || needsTrail) && (
          <div style={{ display: 'grid', gridTemplateColumns: needsLimit && needsStop ? '1fr 1fr' : '1fr', gap: 10 }}>
            {needsLimit && (
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Limit Price</label>
                <input className="input" type="number" step="0.01" value={limitPrice}
                  onChange={e => setLimitPrice(e.target.value)} placeholder="0.00" />
              </div>
            )}
            {needsStop && (
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Stop Price</label>
                <input className="input" type="number" step="0.01" value={stopPrice}
                  onChange={e => setStopPrice(e.target.value)} placeholder="0.00" />
              </div>
            )}
            {needsTrail && (
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Trail %</label>
                <input className="input" type="number" step="0.1" value={trailPct}
                  onChange={e => setTrailPct(e.target.value)} placeholder="e.g. 1.5" />
              </div>
            )}
          </div>
        )}

        {/* Bracket legs */}
        <details>
          <summary style={{ fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
            Bracket / OCO legs (optional)
          </summary>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Take Profit Limit</label>
              <input className="input" type="number" step="0.01" value={tpPrice}
                onChange={e => setTpPrice(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Stop Loss Stop</label>
              <input className="input" type="number" step="0.01" value={slStop}
                onChange={e => setSlStop(e.target.value)} placeholder="0.00" />
            </div>
          </div>
        </details>

        {/* Extended hours */}
        <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={extHours} onChange={e => setExtHours(e.target.checked)} />
          Allow extended hours
        </label>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !symbol}
          className={`btn ${side === 'buy' ? 'btn-primary' : 'btn-danger'}`}
          style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
        >
          {loading ? 'Placing…' : `${side === 'buy' ? 'Buy' : 'Sell'} ${symbol.toUpperCase() || '—'}`}
        </button>

        {/* Result */}
        {result && (
          <div style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: isError ? 'var(--down-bg)' : 'var(--up-bg)',
            color: isError ? 'var(--down)' : 'var(--up)',
            fontSize: 12,
            fontWeight: 600,
          }}>
            {result}
          </div>
        )}
      </form>
    </div>
  )
}
