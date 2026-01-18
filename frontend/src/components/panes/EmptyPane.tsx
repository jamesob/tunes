import { Disc3, ListOrdered, ListMusic, FolderOpen, Terminal, Music, FileAudio, Plus } from 'lucide-react'
import { usePanesStore } from '../../stores/panes'
import { PaneTitleBar } from './PaneTitleBar'

interface EmptyPaneProps {
  paneId: string
}

export function EmptyPane({ paneId }: EmptyPaneProps) {
  const { updatePane } = usePanesStore()

  const options = [
    {
      type: 'now-playing' as const,
      title: 'Now Playing',
      icon: Disc3,
      description: 'Large album art and controls',
    },
    {
      type: 'queue' as const,
      title: 'Play Queue',
      icon: ListOrdered,
      description: 'Queue and play history',
    },
    {
      type: 'playlist' as const,
      title: 'Playlists',
      icon: ListMusic,
      description: 'Create or open a playlist',
    },
    {
      type: 'file-browser' as const,
      title: 'Collections',
      icon: FolderOpen,
      description: 'Browse your music library',
    },
    {
      type: 'genres' as const,
      title: 'Genres',
      icon: Music,
      description: 'Browse by genre',
    },
    {
      type: 'track-list' as const,
      title: 'Recent Tracks',
      icon: FileAudio,
      description: 'Recently added songs',
      config: { trackSource: 'recent' as const, title: 'Recently Added' },
    },
    {
      type: 'dev-log' as const,
      title: 'Dev Log',
      icon: Terminal,
      description: 'Server events and logs',
    },
  ]

  const handleSelect = (option: typeof options[0]) => {
    updatePane(paneId, {
      type: option.type,
      title: option.config?.title || option.title,
      ...(option.config || {}),
    })
  }

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      <PaneTitleBar
        paneId={paneId}
        title="Select Pane Type"
        icon={<Plus className="w-4 h-4 text-muted-foreground" />}
      />
      <div className="flex-1 overflow-auto p-3">
        <div className="grid gap-2">
          {options.map((option, i) => (
            <button
              key={i}
              onClick={() => handleSelect(option)}
              className="flex items-center gap-3 p-3 rounded border bg-background hover:bg-muted text-left transition-colors"
            >
              <option.icon className="w-5 h-5 text-muted-foreground shrink-0" />
              <div>
                <div className="text-sm font-medium">{option.title}</div>
                <div className="text-xs text-muted-foreground">{option.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
