import { X, Plus } from 'lucide-react'
import { usePanesStore, PaneConfig } from '../../stores/panes'

interface PaneWrapperProps {
  pane: PaneConfig
  children: React.ReactNode
}

export function PaneWrapper({ pane, children }: PaneWrapperProps) {
  const { removePane, panes, focusedPaneId, setFocusedPane } = usePanesStore()

  const canClose = panes.length > 1
  const isFocused = focusedPaneId === pane.id

  const handleClick = (e: React.MouseEvent) => {
    // Only set focus if clicking on the pane itself, not on interactive elements
    const target = e.target as HTMLElement
    if (target.closest('button, input, a, [role="button"], select')) return
    setFocusedPane(pane.id)
  }

  return (
    <div
      className={`relative group h-full rounded-lg ${
        isFocused
          ? 'outline outline-2 outline-muted-foreground z-10'
          : ''
      }`}
      onClick={handleClick}
    >
      {children}
      {canClose && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            removePane(pane.id)
          }}
          className={`absolute top-1 right-1 p-1 rounded bg-background/80 hover:bg-destructive hover:text-destructive-foreground transition-opacity ${
            isFocused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
          title="Close pane (x)"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}

interface AddPaneButtonProps {
  className?: string
}

export function AddPaneButton({ className }: AddPaneButtonProps) {
  const { addPane } = usePanesStore()

  const handleAddPane = (type: PaneConfig['type']) => {
    switch (type) {
      case 'file-browser':
        addPane({ type: 'file-browser', title: 'Files' })
        break
      case 'genres':
        addPane({ type: 'genres', title: 'Genres' })
        break
      case 'track-list':
        addPane({ type: 'track-list', title: 'All Tracks', trackSource: 'all' })
        break
      case 'playlist':
        addPane({ type: 'playlist', title: 'New Playlist' })
        break
    }
  }

  return (
    <div className={`flex flex-col items-center justify-center h-full border rounded bg-muted/30 ${className}`}>
      <div className="text-sm text-muted-foreground mb-3">Add a pane</div>
      <div className="flex flex-wrap gap-2 justify-center max-w-48">
        <button
          onClick={() => handleAddPane('file-browser')}
          className="px-3 py-1.5 text-xs rounded bg-background hover:bg-accent border"
        >
          File Browser
        </button>
        <button
          onClick={() => handleAddPane('genres')}
          className="px-3 py-1.5 text-xs rounded bg-background hover:bg-accent border"
        >
          Genres
        </button>
        <button
          onClick={() => handleAddPane('track-list')}
          className="px-3 py-1.5 text-xs rounded bg-background hover:bg-accent border"
        >
          Track List
        </button>
        <button
          onClick={() => handleAddPane('playlist')}
          className="px-3 py-1.5 text-xs rounded bg-background hover:bg-accent border"
        >
          Playlist
        </button>
      </div>
    </div>
  )
}

export function AddPaneSlot() {
  const { openNewPane } = usePanesStore()

  return (
    <button
      onClick={openNewPane}
      className="flex items-center justify-center h-full border-2 border-dashed rounded border-muted hover:border-muted-foreground/50 hover:bg-muted/30 transition-colors"
      title="Add pane (o)"
    >
      <Plus className="w-6 h-6 text-muted-foreground" />
    </button>
  )
}
