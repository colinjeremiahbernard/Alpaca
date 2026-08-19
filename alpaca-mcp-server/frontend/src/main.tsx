import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme.css'
import { Dashboard } from './components/Dashboard'

// Apply initial theme before first render
const saved = (localStorage.getItem('alpaca-theme') ?? 'dark') as 'dark' | 'light'
document.documentElement.setAttribute('data-theme', saved)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>,
)
