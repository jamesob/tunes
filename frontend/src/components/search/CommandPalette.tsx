import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { Command } from 'cmdk'
import { Search, Play, Music, X, ListMusic, FolderOpen, Settings } from 'lucide-react'
import { useSearch, usePlaylists, useBrowse } from '../../api/hooks'
import { useQueueStore } from '../../stores/queue'
import { usePanesStore } from '../../stores/panes'
import type { Track } from '../../types/api'

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenSettings?: () => void
}

export function CommandPalette({ open, onOpenChange, onOpenSettings }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const { data, isLoading } = useSearch(query)
  const { data: playlistsData } = usePlaylists()
  const { data: browseData } = useBrowse('/')
  const { setQueue, queueAppend } = useQueueStore()
  const { addPaneOrFocus } = usePanesStore()

  // Filter playlists and folders by query
  const filteredPlaylists = useMemo(() => {
    if (!query || !playlistsData?.playlists) return []
    const q = query.toLowerCase()
    return playlistsData.playlists.filter((p) => p.name.toLowerCase().includes(q))
  }, [query, playlistsData])

  const filteredFolders = useMemo(() => {
    if (!query || !browseData?.items) return []
    const q = query.toLowerCase()
    return browseData.items.filter((item) => item.is_dir && item.name.toLowerCase().includes(q))
  }, [query, browseData])

  // Check if query matches settings keywords
  const showSettings = useMemo(() => {
    if (!query) return false
    const q = query.toLowerCase()
    return ['settings', 'config', 'configuration', 'options', 'preferences', 'prefs'].some(
      (keyword) => keyword.includes(q) || q.includes(keyword)
    )
  }, [query])

  const handleOpenSettings = useCallback(() => {
    onOpenSettings?.()
    onOpenChange(false)
    setQuery('')
  }, [onOpenSettings, onOpenChange])

  const shiftHeld = useRef(false)

  const handleSelectTrack = useCallback((track: Track) => {
    if (shiftHeld.current) {
      // Shift+Enter: queue the track
      queueAppend(track)
      shiftHeld.current = false
    } else {
      // Enter: play the track
      const tracks = data?.results || []
      const index = tracks.findIndex((t) => t.id === track.id)
      setQueue(tracks, index >= 0 ? index : 0)
      onOpenChange(false)
      setQuery('')
    }
  }, [data, setQueue, queueAppend, onOpenChange])

  const handleSelectPlaylist = useCallback((playlist: { id: number; name: string }) => {
    addPaneOrFocus({
      type: 'playlist',
      title: playlist.name,
      playlistId: playlist.id,
    })
    onOpenChange(false)
    setQuery('')
  }, [addPaneOrFocus, onOpenChange])

  const handleSelectFolder = useCallback((path: string, name: string) => {
    addPaneOrFocus({
      type: 'file-browser',
      title: name,
      path: path,
    })
    onOpenChange(false)
    setQuery('')
  }, [addPaneOrFocus, onOpenChange])

  useEffect(() => {
    if (!open) {
      setQuery('')
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeld.current = true
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        shiftHeld.current = false
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [open])

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Search music"
      className="fixed inset-0 z-50"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => onOpenChange(false)}
      />

      {/* Dialog */}
      <div className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl bg-background border rounded-lg shadow-2xl overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 border-b">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search tracks, albums, artists..."
            className="flex-1 py-3 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 hover:bg-muted rounded"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          )}
          <kbd className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <Command.List className="max-h-80 overflow-auto p-2">
          {isLoading && query && (
            <Command.Loading className="py-6 text-center text-sm text-muted-foreground">
              Searching...
            </Command.Loading>
          )}

          <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
            {query ? 'No results found' : 'Type to search your library'}
          </Command.Empty>

          {/* Settings */}
          {showSettings && onOpenSettings && (
            <Command.Group heading="Actions">
              <Command.Item
                value="settings config options preferences"
                onSelect={handleOpenSettings}
                className="flex items-center gap-3 px-2 py-2 rounded cursor-pointer data-[selected=true]:bg-muted"
              >
                <div className="w-8 h-8 bg-muted rounded flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm">Settings</div>
                  <div className="text-xs text-muted-foreground">Configure theme, display, and collections</div>
                </div>
              </Command.Item>
            </Command.Group>
          )}

          {/* Playlists */}
          {filteredPlaylists.length > 0 && (
            <Command.Group heading="Playlists">
              {filteredPlaylists.map((playlist) => (
                <Command.Item
                  key={`playlist-${playlist.id}`}
                  value={`playlist ${playlist.name}`}
                  onSelect={() => handleSelectPlaylist(playlist)}
                  className="flex items-center gap-3 px-2 py-2 rounded cursor-pointer data-[selected=true]:bg-muted"
                >
                  <div className="w-8 h-8 bg-muted rounded flex items-center justify-center shrink-0">
                    <ListMusic className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{playlist.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {playlist.track_count} {playlist.track_count === 1 ? 'track' : 'tracks'}
                    </div>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Folders */}
          {filteredFolders.length > 0 && (
            <Command.Group heading="Folders">
              {filteredFolders.map((folder) => (
                <Command.Item
                  key={`folder-${folder.path}`}
                  value={`folder ${folder.name}`}
                  onSelect={() => handleSelectFolder(folder.path, folder.name)}
                  className="flex items-center gap-3 px-2 py-2 rounded cursor-pointer data-[selected=true]:bg-muted"
                >
                  <div className="w-8 h-8 bg-muted rounded flex items-center justify-center shrink-0">
                    <FolderOpen className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{folder.name}</div>
                    <div className="text-xs text-muted-foreground">Open in new pane</div>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {/* Tracks */}
          {data?.results && data.results.length > 0 && (
            <Command.Group heading="Tracks">
              {data.results.map((track) => (
                <Command.Item
                  key={track.id}
                  value={`${track.title} ${track.artist} ${track.album}`}
                  onSelect={() => handleSelectTrack(track)}
                  className="flex items-center gap-3 px-2 py-2 rounded cursor-pointer data-[selected=true]:bg-muted"
                >
                  <div className="w-8 h-8 bg-muted rounded flex items-center justify-center shrink-0">
                    <Music className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">
                      {track.title || track.file_name}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {track.artist || 'Unknown Artist'}
                      {track.album && ` · ${track.album}`}
                    </div>
                  </div>
                  <Play className="w-4 h-4 text-muted-foreground opacity-0 group-data-[selected=true]:opacity-100" />
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>

        {/* Footer */}
        <div className="flex items-center gap-4 px-4 py-2 border-t text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <kbd className="bg-muted px-1 py-0.5 rounded font-mono">↑↓</kbd>
            navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="bg-muted px-1 py-0.5 rounded font-mono">↵</kbd>
            play
          </span>
          <span className="flex items-center gap-1">
            <kbd className="bg-muted px-1 py-0.5 rounded font-mono">⇧↵</kbd>
            queue
          </span>
          <span className="flex items-center gap-1">
            <kbd className="bg-muted px-1 py-0.5 rounded font-mono">esc</kbd>
            close
          </span>
        </div>
      </div>
    </Command.Dialog>
  )
}
