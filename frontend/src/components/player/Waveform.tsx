import { useEffect, useState, useRef, useCallback } from 'react'
import { api } from '../../api/client'

interface WaveformProps {
  trackId?: number
  progress: number
  duration: number
  onSeek: (percent: number) => void
}

function generateFallback(): number[] {
  return Array(500).fill(0.3)
}

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function Waveform({ trackId, progress, duration, onSeek }: WaveformProps) {
  const [waveformData, setWaveformData] = useState<number[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [hoverPercent, setHoverPercent] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!trackId) {
      setWaveformData(null)
      return
    }

    setLoading(true)
    api.getWaveform(trackId)
      .then((res) => {
        console.log('Waveform API response:', res)
        setWaveformData(res.waveform)
      })
      .catch((err) => {
        console.error('Waveform fetch error:', err)
        setWaveformData(null)
      })
      .finally(() => setLoading(false))
  }, [trackId])

  const bars = waveformData?.length ? waveformData : generateFallback()
  const progressPercent = duration ? progress / duration : 0

  const getPercentFromEvent = useCallback((clientX: number) => {
    if (!containerRef.current) return 0
    const rect = containerRef.current.getBoundingClientRect()
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!duration) return
    setIsDragging(true)
    const percent = getPercentFromEvent(e.clientX)
    onSeek(percent)
  }, [duration, getPercentFromEvent, onSeek])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const percent = getPercentFromEvent(e.clientX)
    setHoverPercent(percent)
    if (isDragging && duration) {
      onSeek(percent)
    }
  }, [isDragging, duration, getPercentFromEvent, onSeek])

  const handleMouseUp = useCallback(() => setIsDragging(false), [])
  const handleMouseLeave = useCallback(() => {
    setHoverPercent(null)
    setIsDragging(false)
  }, [])

  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseUp = () => setIsDragging(false)
      window.addEventListener('mouseup', handleGlobalMouseUp)
      return () => window.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isDragging])

  return (
    <div
      ref={containerRef}
      className={`relative h-12 cursor-pointer select-none ${loading ? 'opacity-50' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      {/* Waveform bars using SVG for reliable rendering */}
      <svg
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="none"
        viewBox={`0 0 ${bars.length} 100`}
      >
        {bars.map((amplitude, i) => {
          const barPercent = i / bars.length
          const isPlayed = barPercent <= progressPercent
          const barHeight = Math.max(amplitude * 100, 8)
          const y = (100 - barHeight) / 2

          return (
            <rect
              key={i}
              x={i}
              y={y}
              width={0.8}
              height={barHeight}
              rx={0.2}
              className={isPlayed ? 'fill-foreground' : 'fill-muted-foreground/40'}
            />
          )
        })}
      </svg>

      {/* Playhead */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-foreground pointer-events-none"
        style={{ left: `${progressPercent * 100}%` }}
      />

      {/* Current time */}
      <div
        className="absolute bottom-0 px-1 py-0.5 text-[10px] font-mono bg-foreground text-background rounded-sm pointer-events-none"
        style={{
          left: `${progressPercent * 100}%`,
          transform: progressPercent > 0.1 ? 'translateX(-100%)' : 'translateX(0)'
        }}
      >
        {formatTime(progress)}
      </div>

      {/* Duration */}
      <div className="absolute bottom-0 right-0 px-1 py-0.5 text-[10px] font-mono bg-foreground/80 text-background rounded-sm pointer-events-none">
        {formatTime(duration)}
      </div>

      {/* Hover preview */}
      {hoverPercent !== null && !isDragging && Math.abs(hoverPercent - progressPercent) > 0.02 && (
        <div
          className="absolute top-0 px-1 py-0.5 text-[10px] font-mono bg-foreground/60 text-background rounded-sm pointer-events-none"
          style={{
            left: `${hoverPercent * 100}%`,
            transform: 'translateX(-50%)'
          }}
        >
          {formatTime(hoverPercent * duration)}
        </div>
      )}
    </div>
  )
}
