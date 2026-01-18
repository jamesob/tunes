import { SkipBack, SkipForward, Music, Disc3 } from 'lucide-react'
import { usePlayerStore } from '../../stores/player'
import { useQueueStore } from '../../stores/queue'
import { api } from '../../api/client'
import { formatDuration } from '../../lib/utils'
import { PaneTitleBar } from './PaneTitleBar'

interface NowPlayingPaneProps {
  paneId?: string
}

export function NowPlayingPane({ paneId = 'now-playing' }: NowPlayingPaneProps) {
  const { currentTrack, isPlaying, toggle, progress, duration, seek } = usePlayerStore()
  const { playNext, playPrevious } = useQueueStore()

  if (!currentTrack) {
    return (
      <div className="flex flex-col h-full border rounded bg-background">
        <PaneTitleBar
          paneId={paneId}
          title="Now Playing"
          icon={<Disc3 className="w-4 h-4 text-muted-foreground" />}
        />
        <div className="flex-1 flex items-center justify-center text-muted-foreground bg-muted/20">
          <div className="text-center">
            <Music className="w-12 h-12 mx-auto mb-1 opacity-20" />
            <p className="text-xs font-mono opacity-40">no track</p>
          </div>
        </div>
      </div>
    )
  }

  const progressPercent = duration > 0 ? (progress / duration) * 100 : 0

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const percent = x / rect.width
    seek(percent * duration)
  }

  return (
    <div className="flex flex-col h-full border rounded bg-background overflow-hidden">
      <PaneTitleBar
        paneId={paneId}
        title="Now Playing"
        icon={<Disc3 className="w-4 h-4 text-muted-foreground" />}
      />

      {/* Album art - fills available space */}
      <div className="flex-1 bg-black min-h-0">
        {currentTrack.album_id ? (
          <img
            src={api.getAlbumArtUrl(currentTrack.album_id)}
            alt={currentTrack.album || 'Album art'}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
              e.currentTarget.nextElementSibling?.classList.remove('hidden')
            }}
          />
        ) : null}
        <div className={`w-full h-full flex items-center justify-center bg-muted/50 ${currentTrack.album_id ? 'hidden' : ''}`}>
          <Music className="w-16 h-16 text-muted-foreground/20" />
        </div>
      </div>

      {/* Controls section - compact, low-tech */}
      <div className="shrink-0 border-t bg-background">
        {/* Track info */}
        <div className="px-2 py-1 border-b text-[11px] font-mono truncate">
          <span className="text-foreground">{currentTrack.title || currentTrack.file_name}</span>
          <span className="text-muted-foreground"> - {currentTrack.artist || '?'}</span>
        </div>

        {/* Progress bar */}
        <div
          className="h-1 bg-muted cursor-pointer"
          onClick={handleSeek}
        >
          <div
            className="h-full bg-foreground"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Time + Controls */}
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
            {formatDuration(progress * 1000)}
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={playPrevious}
              className="p-1 text-muted-foreground hover:text-foreground"
              title="Previous"
            >
              <SkipBack className="w-3 h-3" />
            </button>
            <button
              onClick={toggle}
              className="px-2 py-0.5 text-[10px] font-mono border hover:bg-muted"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? 'PAUSE' : 'PLAY'}
            </button>
            <button
              onClick={playNext}
              className="p-1 text-muted-foreground hover:text-foreground"
              title="Next"
            >
              <SkipForward className="w-3 h-3" />
            </button>
          </div>

          <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
            {formatDuration(duration * 1000)}
          </span>
        </div>
      </div>
    </div>
  )
}
