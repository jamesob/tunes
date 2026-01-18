import { useState } from 'react'
import { ListMusic, FolderOpen, Plus, ChevronRight, Trash2, Terminal, ListOrdered, Settings } from 'lucide-react'
import { usePlaylists, useBrowse } from '../api/hooks'
import { usePanesStore } from '../stores/panes'
import { api } from '../api/client'
import { useQueryClient } from '@tanstack/react-query'

type SidebarPanel = 'playlists' | 'collections' | null

interface SidebarProps {
  onOpenSettings?: () => void
}

export function Sidebar({ onOpenSettings }: SidebarProps) {
  const [activePanel, setActivePanel] = useState<SidebarPanel>(null)
  const { addPaneOrFocus } = usePanesStore()

  const togglePanel = (panel: SidebarPanel) => {
    setActivePanel(activePanel === panel ? null : panel)
  }

  const openDevLog = () => {
    addPaneOrFocus({ type: 'dev-log', title: 'Dev Log' })
  }

  const openQueue = () => {
    addPaneOrFocus({ type: 'queue', title: 'Queue' })
  }

  return (
    <div className="flex h-full">
      {/* Icon bar */}
      <div className="w-10 bg-muted/30 border-r flex flex-col items-center py-2 gap-1">
        <button
          onClick={() => togglePanel('playlists')}
          className={`p-2 rounded hover:bg-muted transition-colors ${
            activePanel === 'playlists' ? 'bg-muted text-foreground' : 'text-muted-foreground'
          }`}
          title="Playlists"
        >
          <ListMusic className="w-4 h-4" />
        </button>
        <button
          onClick={() => togglePanel('collections')}
          className={`p-2 rounded hover:bg-muted transition-colors ${
            activePanel === 'collections' ? 'bg-muted text-foreground' : 'text-muted-foreground'
          }`}
          title="Collections"
        >
          <FolderOpen className="w-4 h-4" />
        </button>
        <button
          onClick={openQueue}
          className="p-2 rounded hover:bg-muted transition-colors text-muted-foreground"
          title="Queue"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <div className="flex-1" />
        <button
          onClick={openDevLog}
          className="p-2 rounded hover:bg-muted transition-colors text-muted-foreground"
          title="Dev Log"
        >
          <Terminal className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenSettings}
          className="p-2 rounded hover:bg-muted transition-colors text-muted-foreground"
          title="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Expandable panel */}
      {activePanel && (
        <div className="w-48 bg-background border-r overflow-hidden">
          {activePanel === 'playlists' && <PlaylistsPanel />}
          {activePanel === 'collections' && <CollectionsPanel />}
        </div>
      )}
    </div>
  )
}

function PlaylistsPanel() {
  const { data, isLoading } = usePlaylists()
  const { addPane, addPaneOrFocus } = usePanesStore()
  const queryClient = useQueryClient()
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const handleOpenPlaylist = (playlist: { id: number; name: string }) => {
    addPaneOrFocus({
      type: 'playlist',
      title: playlist.name,
      playlistId: playlist.id,
    })
  }

  const handleNewPlaylist = () => {
    // New playlist should always create a new pane
    addPane({
      type: 'playlist',
      title: 'New Playlist',
    })
  }

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    if (deletingId === id) {
      // Confirm delete
      try {
        await api.deletePlaylist(id)
        queryClient.invalidateQueries({ queryKey: ['playlists'] })
      } catch (err) {
        console.error('Failed to delete playlist:', err)
      }
      setDeletingId(null)
    } else {
      setDeletingId(id)
      // Auto-cancel after 3 seconds
      setTimeout(() => setDeletingId(null), 3000)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Playlists</span>
        <button
          onClick={handleNewPlaylist}
          className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
          title="New playlist"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
      <div className="flex-1 overflow-auto py-1">
        {isLoading ? (
          <div className="px-3 py-2 text-xs text-muted-foreground">Loading...</div>
        ) : data?.playlists?.length === 0 ? (
          <div className="px-3 py-2 text-xs text-muted-foreground">No saved playlists</div>
        ) : (
          data?.playlists?.map((playlist) => (
            <div
              key={playlist.id}
              onClick={() => handleOpenPlaylist(playlist)}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer group"
            >
              <ListMusic className="w-3 h-3 text-muted-foreground shrink-0" />
              <span className="text-sm truncate flex-1">{playlist.name}</span>
              <span className="text-xs text-muted-foreground">{playlist.track_count}</span>
              <button
                onClick={(e) => handleDelete(e, playlist.id)}
                className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
                  deletingId === playlist.id
                    ? 'text-destructive opacity-100'
                    : 'text-muted-foreground hover:text-destructive'
                }`}
                title={deletingId === playlist.id ? 'Click again to confirm' : 'Delete playlist'}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function CollectionsPanel() {
  const { data, isLoading } = useBrowse('/')
  const { addPaneOrFocus } = usePanesStore()

  const handleOpenFolder = (path: string, name: string) => {
    addPaneOrFocus({
      type: 'file-browser',
      title: name,
      path: path,
    })
  }

  const directories = data?.items?.filter((item) => item.is_dir) || []

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Collections</span>
      </div>
      <div className="flex-1 overflow-auto py-1">
        {isLoading ? (
          <div className="px-3 py-2 text-xs text-muted-foreground">Loading...</div>
        ) : directories.length === 0 ? (
          <div className="px-3 py-2 text-xs text-muted-foreground">No directories</div>
        ) : (
          <>
            {/* Root folder */}
            <div
              onClick={() => handleOpenFolder('/', 'Music')}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer"
            >
              <FolderOpen className="w-3 h-3 text-muted-foreground shrink-0" />
              <span className="text-sm truncate flex-1">Music (root)</span>
              <ChevronRight className="w-3 h-3 text-muted-foreground" />
            </div>
            {/* Subdirectories */}
            {directories.map((dir) => (
              <div
                key={dir.path}
                onClick={() => handleOpenFolder(dir.path, dir.name)}
                className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer"
              >
                <FolderOpen className="w-3 h-3 text-muted-foreground shrink-0" />
                <span className="text-sm truncate flex-1">{dir.name}</span>
                <ChevronRight className="w-3 h-3 text-muted-foreground" />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
