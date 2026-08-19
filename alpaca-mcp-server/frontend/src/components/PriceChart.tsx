import { useState } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, Title, Tooltip, Legend, Filler,
  type TooltipItem,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { usePolling } from '../hooks/usePolling'
import { fetchStockBars, fetchCryptoBars } from '../api/client'
import type { BarsResponse } from '../types'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler)

const TIMEFRAMES = ['1Min', '5Min', '15Min', '1Hour', '1Day', '1Week']
const LIMITS: Record<string, number> = {
  '1Min': 120, '5Min': 100, '15Min': 80, '1Hour': 72, '1Day': 90, '1Week': 52,
}

function isCrypto(sym: string) { return sym.includes('/') || sym.includes('-') }

export function PriceChart() {
  const [symbol, setSymbol]       = useState('AAPL')
  const [inputSym, setInputSym]   = useState('AAPL')
  const [timeframe, setTimeframe] = useState('1Day')

  const { data, error, loading } = usePolling<BarsResponse>(
    () => isCrypto(symbol)
      ? fetchCryptoBars(symbol, timeframe, LIMITS[timeframe] ?? 60)
      : fetchStockBars(symbol, timeframe, LIMITS[timeframe] ?? 60),
    [symbol, timeframe],
  )

  const bars = data?.bars ?? []

  const labels = bars.map(b => {
    const d = new Date(b.t)
    return timeframe.includes('Day') || timeframe.includes('Week')
      ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  })

  const candleColors = bars.map(b => b.c >= b.o ? 'rgba(74,222,128,0.85)' : 'rgba(248,113,113,0.85)')
  const candleBorders = bars.map(b => b.c >= b.o ? '#4ade80' : '#f87171')

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Volume',
        data: bars.map(b => b.v),
        backgroundColor: 'rgba(251,191,36,0.18)',
        borderColor: 'rgba(251,191,36,0.5)',
        borderWidth: 1,
        yAxisID: 'yVol',
        type: 'bar' as const,
        order: 2,
      },
      {
        label: 'Close',
        data: bars.map(b => b.c),
        backgroundColor: candleColors,
        borderColor: candleBorders,
        borderWidth: 1.5,
        yAxisID: 'y',
        type: 'bar' as const,
        order: 1,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border)',
        borderWidth: 1,
        titleColor: 'var(--gold-bright)',
        bodyColor: 'var(--text-primary)',
        callbacks: {
          label: (ctx: TooltipItem<'bar'>) => {
            const v = ctx.parsed.y ?? 0
            return ctx.dataset.label === 'Volume'
              ? ` Vol: ${v.toLocaleString()}`
              : ` Close: $${v.toFixed(2)}`
          },
        },
      },
    },
    scales: {
      x: {
        grid: { color: 'var(--chart-grid)' },
        ticks: { color: 'var(--text-muted)', maxTicksLimit: 10, maxRotation: 0 },
      },
      y: {
        position: 'right' as const,
        grid: { color: 'var(--chart-grid)' },
        ticks: {
          color: 'var(--text-primary)',
          callback: (v: number | string) => `$${Number(v).toFixed(2)}`,
        },
      },
      yVol: {
        position: 'left' as const,
        grid: { display: false },
        ticks: {
          color: 'var(--text-muted)',
          callback: (v: number | string) => {
            const n = Number(v)
            return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n)
          },
        },
        max: (bars.reduce((m, b) => Math.max(m, b.v), 0)) * 4,
      },
    },
  } as const

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <p className="card-title" style={{ marginBottom: 0 }}>
          Price Chart — <span style={{ color: 'var(--gold-bright)' }}>{symbol}</span>
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form onSubmit={e => { e.preventDefault(); setSymbol(inputSym.toUpperCase()) }} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ width: 100 }}
              value={inputSym}
              onChange={e => setInputSym(e.target.value)}
              placeholder="Symbol…"
            />
            <button className="btn btn-gold" type="submit" style={{ padding: '7px 12px' }}>Go</button>
          </form>
          <div style={{ display: 'flex', gap: 4 }}>
            {TIMEFRAMES.map(tf => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: timeframe === tf ? 'var(--green-dim)' : 'var(--bg-input)',
                  color: timeframe === tf ? 'var(--green-bright)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>Loading chart…</p>}
      {error   && <p style={{ color: 'var(--down)', textAlign: 'center', padding: '20px 0' }}>Error: {error}</p>}

      {!loading && bars.length > 0 && (
        <div style={{ height: 320 }}>
          <Bar data={chartData} options={options} />
        </div>
      )}

      {!loading && bars.length === 0 && !error && (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>No data available</p>
      )}
    </div>
  )
}
