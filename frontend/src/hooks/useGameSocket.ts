import { useEffect, useRef, useState } from 'react'
import { buildWsUrl } from '../lib/api'

export interface SocketEvent {
  event: string
  [key: string]: unknown
}

export function useGameSocket(roomId: string | null) {
  const [events, setEvents] = useState<SocketEvent[]>([])
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<number | null>(null)
  const shouldReconnect = useRef(true)

  useEffect(() => {
    if (!roomId) return
    shouldReconnect.current = true

    const connect = () => {
      const ws = new WebSocket(buildWsUrl(roomId))
      wsRef.current = ws
      ws.onopen = () => {
        setConnected(true)
        setEvents((prev) => [...prev, { event: 'ws_connected' }])
      }
      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data) as SocketEvent
          setEvents((prev) => [...prev, data])
        } catch {}
      }
      ws.onclose = () => {
        setConnected(false)
        if (shouldReconnect.current) {
          reconnectTimer.current = window.setTimeout(connect, 2000)
        }
      }
      ws.onerror = () => ws.close()
    }
    connect()

    return () => {
      shouldReconnect.current = false
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [roomId])

  return { events, connected, clearEvents: () => setEvents([]) }
}