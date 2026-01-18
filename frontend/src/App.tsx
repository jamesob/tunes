import { useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useStatus } from './api/hooks'
import { api } from './api/client'
import { PlayerBar } from './components/player/PlayerBar'
import { PaneGrid } from './components/panes/PaneGrid'
import { AddPaneSlot } from './components/panes/PaneWrapper'
import { CommandPalette } from './components/search/CommandPalette'
import { SettingsDialog } from './components/settings/SettingsDialog'
import { Sidebar } from './components/Sidebar'
import { DndProvider } from './contexts/DndContext'
import { useKeyboard } from './hooks/useKeyboard'
import { usePanesStore } from './stores/panes'
import { useQueueStore } from './stores/queue'
import type { Track } from './types/api'
import { Music, Search, Plus, RotateCcw } from 'lucide-react'

export default function App() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { data: status } = useStatus()
  const { panes, addPane, resetToDefault, reorderPanes, addTrackToPlaylist, reorderPlaylistTrack } = usePanesStore()
  const queryClient = useQueryClient()

  useKeyboard({
    onSearch: () => setSearchOpen(true),
  })

  const handlePaneReorder = useCallback((activeId: string, overId: string) => {
    reorderPanes(activeId, overId)
  }, [reorderPanes])

  const handleTrackDropOnPlaylist = useCallback((track: Track, targetPaneId: string, insertIndex: number) => {
    addTrackToPlaylist(targetPaneId, track, insertIndex)
  }, [addTrackToPlaylist])

  const handleTrackDropOnFileBrowser = useCallback(async (track: Track, targetPath: string) => {
    try {
      await api.moveFile(track.id, targetPath)
      // Invalidate browse queries to refresh file lists
      queryClient.invalidateQueries({ queryKey: ['browse'] })
    } catch (err) {
      console.error('Failed to move file:', err)
    }
  }, [queryClient])

  const handlePlaylistTrackReorder = useCallback((paneId: string, fromIndex: number, toIndex: number) => {
    reorderPlaylistTrack(paneId, fromIndex, toIndex)
  }, [reorderPlaylistTrack])

  const handleTrackDropOnQueue = useCallback((track: Track, insertIndex?: number) => {
    const { items, setQueue } = useQueueStore.getState()
    if (items.length === 0) {
      // If queue is empty, set it as the queue and start playing
      setQueue([track], 0)
    } else if (insertIndex !== undefined) {
      // Insert at specific position
      const newItems = [...items]
      newItems.splice(insertIndex, 0, track)
      const { currentIndex } = useQueueStore.getState()
      // Adjust currentIndex if we inserted before it
      const newCurrentIndex = insertIndex <= currentIndex ? currentIndex + 1 : currentIndex
      useQueueStore.setState({ items: newItems, currentIndex: newCurrentIndex })
    } else {
      // Append to queue
      useQueueStore.setState({ items: [...items, track] })
    }
  }, [])

  const handleQueueTrackReorder = useCallback((fromIndex: number, toIndex: number) => {
    useQueueStore.getState().reorder(fromIndex, toIndex)
  }, [])

  return (
    <DndProvider
      onPaneReorder={handlePaneReorder}
      onTrackDropOnPlaylist={handleTrackDropOnPlaylist}
      onTrackDropOnFileBrowser={handleTrackDropOnFileBrowser}
      onPlaylistTrackReorder={handlePlaylistTrackReorder}
      onTrackDropOnQueue={handleTrackDropOnQueue}
      onQueueTrackReorder={handleQueueTrackReorder}
    >
      <div className="h-screen flex flex-col bg-background dark:bg-background">
        {/* Header */}
        <header className="h-10 border-b flex items-center px-3 gap-2 shrink-0">
          <Music className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium text-sm">tunes</span>

          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 ml-4 px-2 py-1 text-xs text-muted-foreground bg-muted rounded hover:bg-accent"
          >
            <Search className="w-3 h-3" />
            <span>Search</span>
            <kbd className="ml-2 font-mono text-[10px] bg-background px-1 rounded">⌘K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => addPane({ type: 'playlist', title: 'New Playlist' })}
              className="flex items-center gap-1 px-2 py-1 text-xs text-muted-foreground hover:bg-muted rounded"
              title="Add playlist"
            >
              <Plus className="w-3 h-3" />
              <span>Playlist</span>
            </button>
            <button
              onClick={resetToDefault}
              className="p-1 text-muted-foreground hover:bg-muted rounded"
              title="Reset layout"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <span className="text-muted-foreground text-xs font-mono">
              {status ? `${status.tracks} tracks` : 'connecting...'}
            </span>
          </div>
        </header>

        {/* Main content with sidebar */}
        <div className="flex-1 flex overflow-hidden">
          <Sidebar onOpenSettings={() => setSettingsOpen(true)} />
          <main className="flex-1 overflow-hidden p-2">
            <div className="h-full mr-4">
              <PaneGrid panes={panes} />
            </div>
            {panes.length < 9 && panes.length > 0 && panes.length % 3 !== 0 && (
              <div className="absolute bottom-16 right-4">
                <AddPaneSlot />
              </div>
            )}
          </main>
        </div>

        {/* Player bar */}
        <PlayerBar />

        {/* Command palette */}
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} onOpenSettings={() => setSettingsOpen(true)} />

        {/* Settings dialog */}
        <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      </div>
    </DndProvider>
  )
}
