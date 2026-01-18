import type { Track } from '../../types/api'
import { TrackRow } from './TrackRow'
import { usePlayerStore } from '../../stores/player'

interface TrackListProps {
  tracks: Track[]
  emptyMessage?: string
  paneId?: string
  draggable?: boolean
}

export function TrackList({ tracks, emptyMessage = 'No tracks', paneId = 'default', draggable = true }: TrackListProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)

  if (tracks.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {tracks.map((track, index) => (
        <TrackRow
          key={track.id}
          track={track}
          index={index}
          tracks={tracks}
          isActive={currentTrack?.id === track.id}
          paneId={paneId}
          draggable={draggable}
        />
      ))}
    </div>
  )
}
