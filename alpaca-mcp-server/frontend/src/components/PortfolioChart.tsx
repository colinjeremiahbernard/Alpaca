import { useState } from 'react'
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  PointElement, LineElement, Title, Tooltip, Legend, Filler,
  type TooltipItem,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { usePolling } from '../hooks/usePolling'
import { fetchPortfolioHistory } from '../api/client'
import type { PortfolioHistory } from '../types'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const PERIODS = [
  { label: '1D', value: '1D', tf: '5Min' },
  { label: '1W', value: '1W', tf: '1Hour' },
  { label: '1M', value: '1M', tf: '1D' },
  { label: '3M', value: '3M', tf: '1D' },
  { label: '1Y', value: '1A', tf: '1D' },
]

export function PortfolioChart() {
  const [period, setPeriod] = useState(PERIODS[2])

  const { data, error, loading } = usePolling<PortfolioHistory>(
    () => fetchPortfolioHistory(period.value, period.tf),
    [period.value],
  )

  const timestamps = data?.timestamp ?? []
  const equity     = data?.equity ?? []
  const pl         = data?.profit_loss ?? []

  const labels = timestamps.map(ts =>
    new Date(ts * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  )

  const last = equity.at(-1) ?? 0
  const isPositive = last >= (equity[0] ?? 0)
  const lineColor  = isPositive ? 'var(--green-bright)' : 'var(--down)'
  const fillColor  = isPositive ? 'rgba(74,222,128,0.08)' : 'rgba(248,113,113,0.08)'

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Equity',
        data: equity,
        borderColor: lineColor,
        backgroundColor: fillColor,
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 4,
        yAxisID: 'y',
      },
      {
        label: 'P&L',
        data: pl,
        borderColor: 'rgba(251,191,36,0.7)',
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderDash: [4, 4],
        fill: false,
        tension: 0.3,
        pointRadius: 0,
        yAxisID: 'yPL',
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: {
        labels: { color: 'var(--text-secondary)', font: { size: 11 } },
      },
      tooltip: {
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border)',
        borderWidth: 1,
        titleColor: 'var(--gold-bright)',
        bodyColor: 'var(--text-primary)',
        callbacks: {
          label: (ctx: TooltipItem<'line'>) =>
            `${ctx.dataset.label ?? ''}: $${(ctx.parsed.y ?? 0).toFixed(2)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { color: 'var(--chart-grid)' },
        ticks: { color: 'var(--text-muted)', maxTicksLimit: 8, maxRotation: 0 },
      },
      y: {
        position: 'right' as const,
        grid: { color: 'var(--chart-grid)' },
        ticks: {
          color: 'var(--text-primary)',
          callback: (v: number | string) => `$${Number(v).toFixed(0)}`,
        },
      },
      yPL: {
        position: 'left' as const,
        grid: { display: false },
        ticks: {
          color: 'var(--gold-dim)',
          callback: (v: number | string) => `$${Number(v).toFixed(0)}`,
        },
      },
    },
  } as const

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <p className="card-title" style={{ marginBottom: 0 }}>Portfolio History</p>
        <div style={{ display: 'flex', gap: 4 }}>
          {PERIODS.map(p => (
            <button
              key={p.value}
              onClick={() => setPeriod(p)}
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid var(--border)',
                background: period.value === p.value ? 'var(--green-dim)' : 'var(--bg-input)',
                color: period.value === p.value ? 'var(--green-bright)' : 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading && <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>Loading…</p>}
      {error   && <p style={{ color: 'var(--down)', textAlign: 'center', padding: '20px 0' }}>Error: {error}</p>}

      {!loading && equity.length > 0 && (
        <div style={{ height: 280 }}>
          <Line data={chartData} options={options} />
        </div>
      )}
    </div>
  )
}
