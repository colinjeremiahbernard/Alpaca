import { useState } from 'react'
import { useTheme } from '../hooks/useTheme'
import { AccountOverview } from './AccountOverview'
import { PositionsTable } from './PositionsTable'
import { OrderHistory } from './OrderHistory'
import { PriceChart } from './PriceChart'
import { PortfolioChart } from './PortfolioChart'
import { OrderEntry } from './OrderEntry'
import { WatchlistPanel } from './WatchlistPanel'
import { OptionChain } from './OptionChain'
import type { NavSection } from '../types'

interface NavItem {
  id: NavSection
  label: string
  icon: string
}

const NAV: NavItem[] = [
  { id: 'overview',    label: 'Overview',      icon: '◈' },
  { id: 'positions',   label: 'Positions',     icon: '▤' },
  { id: 'orders',      label: 'Orders',        icon: '≡' },
  { id: 'chart',       label: 'Price Chart',   icon: '▲' },
  { id: 'order-entry', label: 'Place Order',   icon: '⊕' },
  { id: 'watchlists',  label: 'Watchlists',    icon: '☆' },
  { id: 'options',     label: 'Options Chain', icon: '◇' },
]

export function Dashboard() {
  const { theme, toggle } = useTheme()
  const [section, setSection] = useState<NavSection>('overview')

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* ── Sidebar ── */}
      <aside style={{
        width: 'var(--sidebar-width)',
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflowY: 'auto',
      }}>
        {/* Logo */}
        <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 26, lineHeight: 1 }}>🦙</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--gold-bright)', letterSpacing: '-0.01em' }}>
                Alpaca
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Paper Trading
              </div>
            </div>
          </div>
        </div>

        {/* Nav items */}
        <nav style={{ flex: 1, padding: '12px 8px' }}>
          {NAV.map(item => {
            const active = section === item.id
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: active ? 'var(--bg-hover)' : 'transparent',
                  color: active ? 'var(--gold-bright)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: active ? 700 : 400,
                  textAlign: 'left',
                  marginBottom: 2,
                  transition: 'background 0.15s, color 0.15s',
                  borderLeft: active ? '3px solid var(--gold-mid)' : '3px solid transparent',
                }}
              >
                <span style={{ fontSize: 15, width: 18, textAlign: 'center' }}>{item.icon}</span>
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* Theme toggle + pulse */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: 'var(--green-bright)',
              boxShadow: '0 0 6px var(--green-mid)',
              animation: 'pulse 2s infinite',
            }} />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Live · 3s</span>
          </div>
          <button
            className="btn btn-secondary"
            style={{ width: '100%', justifyContent: 'center', fontSize: 12 }}
            onClick={toggle}
          >
            {theme === 'dark' ? '☀ Light' : '☾ Dark'}
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main style={{ flex: 1, padding: '24px', overflowY: 'auto', minWidth: 0 }}>
        {/* Header bar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 24,
        }}>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
            {NAV.find(n => n.id === section)?.label}
          </h1>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
          </span>
        </div>

        {/* Sections */}
        {section === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <AccountOverview />
            <PortfolioChart />
            <PositionsTable />
          </div>
        )}

        {section === 'positions' && <PositionsTable />}

        {section === 'orders' && <OrderHistory />}

        {section === 'chart' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <PriceChart />
            <PortfolioChart />
          </div>
        )}

        {section === 'order-entry' && (
          <div style={{ maxWidth: 560 }}>
            <OrderEntry />
          </div>
        )}

        {section === 'watchlists' && <WatchlistPanel />}

        {section === 'options' && <OptionChain />}
      </main>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  )
}
