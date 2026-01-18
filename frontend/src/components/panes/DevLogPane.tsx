import { useEffect, useState, useRef } from 'react'
import { Terminal, Wifi, WifiOff, Trash2, RefreshCw, FolderSearch, Fingerprint } from 'lucide-react'
import { api } from '../../api/client'
import { PaneTitleBar } from './PaneTitleBar'

interface LogEvent {
  type: string
  timestamp: number
  message: string
  data?: Record<string, unknown>
}

// Light, pastel colors for event types
const EVENT_COLORS: Record<string, string> = {
  connected: 'text-emerald-600 dark:text-emerald-400',
  scan_started: 'text-blue-600 dark:text-blue-400',
  scan_completed: 'text-blue-600 dark:text-blue-400',
  tracks_batch: 'text-violet-500 dark:text-violet-400',
  track_added: 'text-violet-500 dark:text-violet-400',
  waveform_batch: 'text-amber-500 dark:text-amber-400',
  waveform_generated: 'text-amber-500 dark:text-amber-400',
  playlist_saved: 'text-teal-500 dark:text-teal-400',
  file_moved: 'text-orange-500 dark:text-orange-400',
  migration: 'text-sky-600 dark:text-sky-400',
  api_request: 'text-neutral-400 dark:text-neutral-500',
}

const EVENT_ICONS: Record<string, string> = {
  connected: '●',
  scan_started: '▶',
  scan_completed: '■',
  tracks_batch: '♪',
  track_added: '♪',
  waveform_batch: '∿',
  waveform_generated: '∿',
  playlist_saved: '💾',
  file_moved: '→',
  migration: '↑',
  api_request: '◇',
}

interface DevLogPaneProps {
  paneId?: string
}

export function DevLogPane({ paneId = 'dev-log' }: DevLogPaneProps) {
  const [events, setEvents] = useState<LogEvent[]>([])
  const [connected, setConnected] = useState(false)
  const [autoScroll, setAutoScroll] = useState(true)
  const [backfilling, setBackfilling] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [fingerprinting, setFingerprinting] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  const triggerRescan = async () => {
    setScanning(true)
    try {
      await api.triggerScan()
    } catch (err) {
      console.error('Rescan failed:', err)
    } finally {
      setTimeout(() => setScanning(false), 2000)
    }
  }

  const triggerFingerprint = async () => {
    setFingerprinting(true)
    try {
      await api.backfillFingerprints()
    } catch (err) {
      console.error('Fingerprint backfill failed:', err)
    } finally {
      setTimeout(() => setFingerprinting(false), 2000)
    }
  }

  const triggerBackfill = async () => {
    setBackfilling(true)
    try {
      await api.backfillWaveforms()
    } catch (err) {
      console.error('Backfill failed:', err)
    } finally {
      setTimeout(() => setBackfilling(false), 2000)
    }
  }

  useEffect(() => {
    const connect = () => {
      const es = new EventSource('/api/events')
      eventSourceRef.current = es

      es.onopen = () => {
        setConnected(true)
      }

      es.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data) as LogEvent
          setEvents((prev) => {
            const newEvents = [...prev, event]
            // Keep last 500 events
            if (newEvents.length > 500) {
              return newEvents.slice(-500)
            }
            return newEvents
          })
        } catch {
          // Ignore parse errors
        }
      }

      es.onerror = () => {
        setConnected(false)
        es.close()
        // Reconnect after 3 seconds
        setTimeout(connect, 3000)
      }
    }

    connect()

    return () => {
      eventSourceRef.current?.close()
    }
  }, [])

  useEffect(() => {
    if (autoScroll && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [events, autoScroll])

  const handleScroll = () => {
    if (!logRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = logRef.current
    // Disable auto-scroll if user scrolls up
    setAutoScroll(scrollHeight - scrollTop - clientHeight < 50)
  }

  const clearLog = () => {
    setEvents([])
  }

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp * 1000)
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      <PaneTitleBar
        paneId={paneId}
        title="Log"
        icon={<Terminal className="w-3 h-3 text-muted-foreground" />}
      >
        <span className={`flex items-center gap-1 text-[10px] ${connected ? 'text-foreground' : 'text-neutral-400'}`}>
          {connected ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
        </span>
        <button
          onClick={triggerRescan}
          disabled={scanning}
          className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground disabled:opacity-50"
          title="Rescan library"
        >
          <FolderSearch className={`w-2.5 h-2.5 ${scanning ? 'animate-pulse' : ''}`} />
        </button>
        <button
          onClick={triggerFingerprint}
          disabled={fingerprinting}
          className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground disabled:opacity-50"
          title="Backfill fingerprints (detect duplicates)"
        >
          <Fingerprint className={`w-2.5 h-2.5 ${fingerprinting ? 'animate-pulse' : ''}`} />
        </button>
        <button
          onClick={triggerBackfill}
          disabled={backfilling}
          className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground disabled:opacity-50"
          title="Backfill waveforms"
        >
          <RefreshCw className={`w-2.5 h-2.5 ${backfilling ? 'animate-spin' : ''}`} />
        </button>
        <button
          onClick={clearLog}
          className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
          title="Clear log"
        >
          <Trash2 className="w-2.5 h-2.5" />
        </button>
      </PaneTitleBar>

      {/* Log content */}
      <div
        ref={logRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto font-mono text-[11px] leading-tight px-1.5 py-1 bg-muted/30"
      >
        {events.length === 0 ? (
          <div className="text-muted-foreground text-center py-2 text-xs">
            Waiting for events...
          </div>
        ) : (
          events.map((event, idx) => (
            <div key={idx} className="flex gap-1 py-px hover:bg-muted/50">
              <span className="text-muted-foreground/70 shrink-0 w-14 tabular-nums">
                {formatTime(event.timestamp)}
              </span>
              <span className={`shrink-0 w-3 text-center ${EVENT_COLORS[event.type] || 'text-gray-400'}`}>
                {EVENT_ICONS[event.type] || '•'}
              </span>
              <span className={`truncate ${EVENT_COLORS[event.type] || 'text-foreground'}`}>
                {event.message}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-2 py-1 border-t text-[10px] text-muted-foreground flex items-center">
        <span>{events.length}</span>
        {!autoScroll && (
          <button
            onClick={() => {
              setAutoScroll(true)
              if (logRef.current) {
                logRef.current.scrollTop = logRef.current.scrollHeight
              }
            }}
            className="ml-auto text-[10px] text-primary hover:underline"
          >
            ↓ scroll
          </button>
        )}
      </div>
    </div>
  )
}
