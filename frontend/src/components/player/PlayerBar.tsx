import { useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Volume2, ListMusic, Music } from 'lucide-react'
import { usePlayerStore } from '../../stores/player'
import { useQueueStore } from '../../stores/queue'
import { QueuePanel } from './QueuePanel'
import { Waveform } from './Waveform'
import { api } from '../../api/client'

export function PlayerBar() {
  const [queueOpen, setQueueOpen] = useState(false)
  const { currentTrack, isPlaying, progress, duration, volume, toggle, seek, setVolume } =
    usePlayerStore()
  const { playNext, playPrevious, items, currentIndex } = useQueueStore()

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value))
  }

  const queueCount = items.length - currentIndex - 1

  return (
    <footer className="h-16 border-t flex items-center px-4 gap-4 shrink-0 bg-background relative">
      {/* Album art */}
      <div className="w-10 h-10 bg-muted rounded flex items-center justify-center shrink-0 overflow-hidden">
        {currentTrack?.album_id ? (
          <img
            src={api.getAlbumArtUrl(currentTrack.album_id)}
            alt=""
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
              e.currentTarget.nextElementSibling?.classList.remove('hidden')
            }}
          />
        ) : null}
        <Music className={`w-4 h-4 text-muted-foreground ${currentTrack?.album_id ? 'hidden' : ''}`} />
      </div>

      {/* Track info */}
      <div className="w-48 min-w-0 shrink-0">
        <div className="text-sm truncate">
          {currentTrack?.title || currentTrack?.file_name || 'No track playing'}
        </div>
        <div className="text-xs text-muted-foreground truncate">
          {currentTrack?.artist || '—'}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={playPrevious}
          className="p-1.5 hover:bg-muted rounded"
          disabled={!currentTrack}
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          onClick={toggle}
          className="w-8 h-8 rounded-full bg-foreground text-background flex items-center justify-center hover:opacity-80 disabled:opacity-50"
          disabled={!currentTrack}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" />
          )}
        </button>

        <button
          onClick={playNext}
          className="p-1.5 hover:bg-muted rounded"
          disabled={!currentTrack}
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Waveform */}
      <div className="flex-1 min-w-0">
        <Waveform
          trackId={currentTrack?.id}
          progress={progress}
          duration={duration}
          onSeek={(percent) => seek(percent * duration)}
        />
      </div>

      {/* Volume */}
      <div className="flex items-center gap-2 shrink-0">
        <Volume2 className="w-4 h-4 text-muted-foreground" />
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={handleVolume}
          className="w-20 h-1 accent-foreground"
        />
      </div>

      {/* Queue button */}
      <div className="relative">
        <button
          onClick={() => setQueueOpen(!queueOpen)}
          className={`p-2 rounded hover:bg-muted relative ${queueOpen ? 'bg-muted' : ''}`}
        >
          <ListMusic className="w-4 h-4" />
          {queueCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-foreground text-background text-[10px] rounded-full flex items-center justify-center">
              {queueCount > 9 ? '9+' : queueCount}
            </span>
          )}
        </button>

        <QueuePanel open={queueOpen} onClose={() => setQueueOpen(false)} />
      </div>
    </footer>
  )
}
