import { TrackList } from '../tracks/TrackList'
import { PaneTitleBar } from './PaneTitleBar'
import type { Track } from '../../types/api'

interface TrackListPaneProps {
  paneId: string
  title: string
  tracks: Track[]
  isLoading?: boolean
  emptyMessage?: string
}

export function TrackListPane({ paneId, title, tracks, isLoading, emptyMessage }: TrackListPaneProps) {
  return (
    <div className="flex flex-col h-full border rounded bg-background">
      <PaneTitleBar paneId={paneId} title={title}>
        <span className="text-xs text-muted-foreground">
          {tracks.length} tracks
        </span>
      </PaneTitleBar>

      <div className="flex-1 overflow-auto scrollbar-thin p-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : (
          <TrackList tracks={tracks} emptyMessage={emptyMessage} paneId={paneId} />
        )}
      </div>
    </div>
  )
}
