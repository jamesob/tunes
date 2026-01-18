import { PaneConfig } from '../../stores/panes'
import { useRecentTracks, useUnplayedTracks, useTracks } from '../../api/hooks'
import { FileBrowserPane } from './FileBrowserPane'
import { TrackListPane } from './TrackListPane'
import { GenresPane } from './GenresPane'
import { PlaylistPane } from './PlaylistPane'
import { DevLogPane } from './DevLogPane'
import { QueuePane } from './QueuePane'
import { NowPlayingPane } from './NowPlayingPane'
import { EmptyPane } from './EmptyPane'
import { PaneWrapper } from './PaneWrapper'

interface PaneRendererProps {
  pane: PaneConfig
}

export function PaneRenderer({ pane }: PaneRendererProps) {
  let content: React.ReactNode

  switch (pane.type) {
    case 'file-browser':
      content = <FileBrowserPane paneId={pane.id} title={pane.title} />
      break

    case 'genres':
      content = <GenresPane paneId={pane.id} />
      break

    case 'playlist':
      content = <PlaylistPane paneId={pane.id} title={pane.title} playlistId={pane.playlistId} tracks={pane.tracks} />
      break

    case 'track-list':
      content = <TrackListBySource pane={pane} />
      break

    case 'search-results':
      content = <SearchResultsPane pane={pane} />
      break

    case 'dev-log':
      content = <DevLogPane paneId={pane.id} />
      break

    case 'queue':
      content = <QueuePane paneId={pane.id} />
      break

    case 'now-playing':
      content = <NowPlayingPane paneId={pane.id} />
      break

    case 'empty':
      content = <EmptyPane paneId={pane.id} />
      break

    default:
      content = (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          Unknown pane type
        </div>
      )
  }

  return <PaneWrapper pane={pane}>{content}</PaneWrapper>
}

function TrackListBySource({ pane }: { pane: PaneConfig }) {
  const { data: recentData, isLoading: recentLoading } = useRecentTracks(50)
  const { data: unplayedData, isLoading: unplayedLoading } = useUnplayedTracks(50)
  const { data: allData, isLoading: allLoading } = useTracks(100, 0)

  switch (pane.trackSource) {
    case 'recent':
      return (
        <TrackListPane
          paneId={pane.id}
          title={pane.title}
          tracks={recentData?.tracks || []}
          isLoading={recentLoading}
          emptyMessage="No recent tracks"
        />
      )
    case 'unplayed':
      return (
        <TrackListPane
          paneId={pane.id}
          title={pane.title}
          tracks={unplayedData?.tracks || []}
          isLoading={unplayedLoading}
          emptyMessage="No unplayed tracks"
        />
      )
    case 'all':
    default:
      return (
        <TrackListPane
          paneId={pane.id}
          title={pane.title}
          tracks={allData?.tracks || []}
          isLoading={allLoading}
          emptyMessage="No tracks"
        />
      )
  }
}

function SearchResultsPane({ pane }: { pane: PaneConfig }) {
  // This would use the search query to fetch results
  return (
    <TrackListPane
      paneId={pane.id}
      title={pane.title || `Search: ${pane.searchQuery}`}
      tracks={[]}
      isLoading={false}
      emptyMessage="No results"
    />
  )
}
