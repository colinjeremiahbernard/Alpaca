import { useState, useEffect, useCallback, useRef } from 'react'

interface PollingOptions {
  interval?: number   // ms, default 3000
  enabled?: boolean   // pause polling when false
}

interface PollingResult<T> {
  data: T | null
  error: string | null
  loading: boolean
  refresh: () => void
}

export function usePolling<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  { interval = 3000, enabled = true }: PollingOptions = {},
): PollingResult<T> {
  const [data, setData]     = useState<T | null>(null)
  const [error, setError]   = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const run = useCallback(async () => {
    if (!enabled) return
    try {
      const result = await fetcher()
      if (mountedRef.current) {
        setData(result)
        setError(null)
        setLoading(false)
      }
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : String(e))
        setLoading(false)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  useEffect(() => {
    mountedRef.current = true
    setLoading(true)
    run()

    if (enabled) {
      timerRef.current = setInterval(run, interval)
    }

    return () => {
      mountedRef.current = false
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [run, interval, enabled])

  return { data, error, loading, refresh: run }
}
