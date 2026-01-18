import { useState, useEffect, useRef, useCallback } from 'react'
import { Edit2, Check, Play, Trash2, Cloud, CloudOff, Loader2 } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useQueryClient } from '@tanstack/react-query'
import { usePanesStore } from '../../stores/panes'
import { useQueueStore } from '../../stores/queue'
import { useSettingsStore } from '../../stores/settings'
import { useDragContext, PaneDragData } from '../../contexts/DndContext'
import { usePlaylist } from '../../api/hooks'
import { api } from '../../api/client'
import { formatDuration } from '../../lib/utils'
import type { Track } from '../../types/api'

interface PlaylistPaneProps {
  paneId: string
  title: string
  playlistId?: number
  tracks?: Track[]
}

function PlaylistInsertZone({ paneId, index, isActive }: { paneId: string; index: number; isActive: boolean }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `playlist-drop-${paneId}-index-${index}`,
    data: { type: 'playlist-drop-zone', paneId, index },
  })

  return (
    <div
      ref={setNodeRef}
      className={`transition-all ${
        isActive
          ? isOver
            ? 'h-6 bg-primary/30 mx-2 rounded'
            : 'h-1'
          : 'h-0'
      }`}
    />
  )
}

function PlaylistTrack({
  track,
  index,
  paneId,
  onPlay,
  onRemove,
  isReorderActive,
  isActive,
}: {
  track: Track
  index: number
  paneId: string
  onPlay: () => void
  onRemove: () => void
  isReorderActive: boolean
  isActive: boolean
}) {
  const { trackViewMode } = useSettingsStore()
  const isCondensed = trackViewMode === 'condensed'

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `playlist-track-${paneId}-${index}`,
    data: { type: 'playlist-track', paneId, index, track },
  })

  // Drop zone for reordering within playlist
  const { setNodeRef: setReorderDropRef, isOver: isOverReorder } = useDroppable({
    id: `playlist-reorder-${paneId}-${index}`,
    data: { type: 'playlist-reorder-zone', paneId, index },
  })

  const showBorder = isOverReorder && isReorderActive

  return (
    <div
      ref={(node) => {
        setDragRef(node)
        setReorderDropRef(node)
      }}
      {...attributes}
      {...listeners}
      className={`flex items-center gap-2 px-3 hover:bg-muted cursor-grab active:cursor-grabbing group ${isCondensed ? 'py-1' : 'py-1.5'} ${isDragging ? 'opacity-50' : ''} ${showBorder ? 'border-t-2 border-primary' : ''} ${isActive ? 'bg-foreground/10' : ''}`}
    >
      <span className={`w-5 text-muted-foreground text-center ${isCondensed ? 'text-[11px]' : 'text-xs'}`}>{index + 1}</span>

      {isCondensed ? (
        // Condensed view: everything on one line
        <>
          <div className="flex-1 min-w-0 truncate text-[12px]" onClick={onPlay}>
            {track.title || track.file_name}
          </div>
          <div className="text-[11px] text-muted-foreground truncate max-w-[100px]">
            {track.artist || '—'}
          </div>
          <div className="text-[11px] text-muted-foreground tabular-nums w-10 text-right">
            {track.duration_ms ? formatDuration(track.duration_ms) : '—'}
          </div>
        </>
      ) : (
        // Full view: title and artist on separate lines
        <div className="flex-1 min-w-0" onClick={onPlay}>
          <div className="text-sm truncate">{track.title || track.file_name}</div>
          <div className="text-xs text-muted-foreground truncate">{track.artist || 'Unknown Artist'}</div>
        </div>
      )}

      <Play
        className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
        onClick={(e) => {
          e.stopPropagation()
          onPlay()
        }}
      />
      <Trash2
        className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-pointer hover:text-destructive shrink-0"
        onClick={(e) => {
          e.stopPropagation()
          onRemove()
        }}
      />
    </div>
  )
}

function PlaylistContent({
  paneId,
  tracks,
  isTrackDragging,
  isReorderDragging,
  activeIndex,
  onPlay,
  onRemove,
}: {
  paneId: string
  tracks: Track[]
  isTrackDragging: boolean
  isReorderDragging: boolean
  activeIndex: number
  onPlay: (index: number) => void
  onRemove: (index: number) => void
}) {
  // Drop zone for empty playlist
  const { setNodeRef: setEmptyDropRef, isOver: isOverEmpty } = useDroppable({
    id: `playlist-drop-${paneId}-index-0`,
    data: { type: 'playlist-drop-zone', paneId, index: 0 },
  })

  if (tracks.length === 0) {
    return (
      <div
        ref={setEmptyDropRef}
        data-testid={`playlist-drop-${paneId}`}
        className={`flex-1 flex flex-col items-center justify-center text-center p-4 transition-colors ${
          isTrackDragging && isOverEmpty
            ? 'bg-primary/20 border-2 border-dashed border-primary'
            : ''
        }`}
      >
        <div className="text-sm text-muted-foreground mb-2">
          {isTrackDragging && isOverEmpty ? 'Drop track here' : 'This playlist is empty'}
        </div>
        <div className="text-xs text-muted-foreground">
          {isTrackDragging && isOverEmpty ? '' : 'Drag tracks here or use the context menu to add songs'}
        </div>
      </div>
    )
  }

  // Drop zone for appending at end during reorder
  const { setNodeRef: setReorderEndRef, isOver: isOverReorderEnd } = useDroppable({
    id: `playlist-reorder-${paneId}-${tracks.length}`,
    data: { type: 'playlist-reorder-zone', paneId, index: tracks.length },
  })

  // Fallback drop zone for appending when dropping anywhere on the track list
  const { setNodeRef: setContentDropRef, isOver: isOverContent } = useDroppable({
    id: `playlist-drop-${paneId}-index-${tracks.length}`,
    data: { type: 'playlist-drop-zone', paneId, index: tracks.length },
  })

  return (
    <div
      ref={setContentDropRef}
      className={`flex-1 flex flex-col overflow-auto scrollbar-thin py-1 transition-colors ${
        isTrackDragging && isOverContent ? 'bg-primary/10 rounded' : ''
      }`}
    >
      {/* Track list */}
      <div className="shrink-0">
        {tracks.map((track, idx) => (
          <div key={`${track.id}-${idx}`}>
            <PlaylistInsertZone paneId={paneId} index={idx} isActive={isTrackDragging} />
            <PlaylistTrack
              track={track}
              index={idx}
              paneId={paneId}
              onPlay={() => onPlay(idx)}
              onRemove={() => onRemove(idx)}
              isReorderActive={isReorderDragging}
              isActive={activeIndex === idx}
            />
          </div>
        ))}
      </div>

      {/* Drop zone at end for reordering - takes remaining space */}
      <div
        ref={setReorderEndRef}
        className={`mx-2 rounded transition-all flex-1 ${
          isReorderDragging && isOverReorderEnd ? 'min-h-[40px] bg-primary/30' : ''
        }`}
      />
    </div>
  )
}

export function PlaylistPane({ paneId, title: initialTitle, playlistId, tracks: propTracks }: PlaylistPaneProps) {
  const [isEditing, setIsEditing] = useState(!playlistId)
  const [editTitle, setEditTitle] = useState(initialTitle)
  const [isSaving, setIsSaving] = useState(false)
  const { updatePane, removeTrackFromPlaylist, setPlaylistTracks, panes } = usePanesStore()
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedTracksRef = useRef<string>('')
  const { setQueue, updateSourceTracks, sourcePaneId, currentIndex: queueCurrentIndex } = useQueueStore()
  const { activeItem } = useDragContext()
  const queryClient = useQueryClient()

  // Pane dragging
  const canDragPane = panes.length > 1
  const paneDragData: PaneDragData = { type: 'pane', paneId }
  const {
    attributes: paneDragAttributes,
    listeners: paneDragListeners,
    setNodeRef: setPaneDragRef,
    isDragging: isPaneDragging,
  } = useDraggable({
    id: `pane-drag-${paneId}`,
    data: paneDragData,
    disabled: !canDragPane || isEditing,
  })

  // Load tracks from backend if this is a saved playlist
  const { data: savedPlaylist } = usePlaylist(playlistId || 0)

  // Use saved playlist tracks if available and no local tracks
  useEffect(() => {
    if (savedPlaylist?.tracks && savedPlaylist.tracks.length > 0 && (!propTracks || propTracks.length === 0)) {
      setPlaylistTracks(paneId, savedPlaylist.tracks)
    }
  }, [savedPlaylist, paneId, setPlaylistTracks, propTracks])

  const tracks = propTracks || []
  const isTrackDragging = activeItem?.type === 'track' || activeItem?.type === 'playlist-track'
  const isReorderDragging = activeItem?.type === 'playlist-track' && 'paneId' in activeItem && activeItem.paneId === paneId
  const isSaved = !!playlistId

  // Auto-save function
  const savePlaylist = useCallback(async (trackIds: number[], currentPlaylistId?: number) => {
    setIsSaving(true)
    try {
      if (currentPlaylistId) {
        await api.setPlaylistTracks(currentPlaylistId, trackIds)
      } else {
        // Create new playlist first
        const { id } = await api.createPlaylist(editTitle || 'New Playlist')
        await api.setPlaylistTracks(id, trackIds)
        updatePane(paneId, { playlistId: id })
      }
      queryClient.invalidateQueries({ queryKey: ['playlists'] })
      if (currentPlaylistId) {
        queryClient.invalidateQueries({ queryKey: ['playlist', currentPlaylistId] })
      }
    } catch (err) {
      console.error('Failed to save playlist:', err)
    } finally {
      setIsSaving(false)
    }
  }, [editTitle, paneId, updatePane, queryClient])

  // Auto-save when tracks change (debounced)
  useEffect(() => {
    const currentTrackIds = tracks.map(t => t.id).join(',')

    // Skip if tracks haven't changed from last save
    if (currentTrackIds === lastSavedTracksRef.current) {
      return
    }

    // Clear any pending save
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    // Don't auto-save empty playlists that aren't saved yet
    if (tracks.length === 0 && !playlistId) {
      return
    }

    // Debounce the save
    saveTimeoutRef.current = setTimeout(() => {
      lastSavedTracksRef.current = currentTrackIds
      savePlaylist(tracks.map(t => t.id), playlistId)
    }, 500)

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [tracks, playlistId, savePlaylist])

  // Initialize lastSavedTracksRef when playlist loads
  useEffect(() => {
    if (savedPlaylist?.tracks) {
      lastSavedTracksRef.current = savedPlaylist.tracks.map(t => t.id).join(',')
    }
  }, [savedPlaylist])

  const handleSaveTitle = async () => {
    updatePane(paneId, { title: editTitle })
    setIsEditing(false)

    // If saved playlist, update name on backend
    if (playlistId) {
      try {
        await api.updatePlaylist(playlistId, editTitle)
        queryClient.invalidateQueries({ queryKey: ['playlists'] })
      } catch (err) {
        console.error('Failed to update playlist name:', err)
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveTitle()
    } else if (e.key === 'Escape') {
      setEditTitle(initialTitle)
      setIsEditing(false)
    }
  }

  const handlePlay = (index: number) => {
    setQueue(tracks, index, paneId)
  }

  // Sync playlist changes to queue when this playlist is the source
  useEffect(() => {
    if (sourcePaneId === paneId && tracks.length > 0) {
      updateSourceTracks(paneId, tracks)
    }
  }, [tracks, sourcePaneId, paneId, updateSourceTracks])

  const handleRemove = (index: number) => {
    removeTrackFromPlaylist(paneId, index)
  }

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      {/* Header */}
      <div className={`flex items-center gap-2 px-3 py-2 border-b shrink-0 ${isPaneDragging ? 'opacity-50' : ''}`}>
        {isEditing ? (
          <>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 px-2 py-0.5 text-sm font-medium bg-muted rounded border-0 focus:outline-none focus:ring-1 focus:ring-ring"
              autoFocus
              placeholder="Playlist name"
            />
            <button onClick={handleSaveTitle} className="p-1 hover:bg-muted rounded">
              <Check className="w-4 h-4 text-primary" />
            </button>
          </>
        ) : (
          <>
            <span title={isSaved ? 'Saved playlist' : 'Unsaved playlist'}>
              {isSaving ? (
                <Loader2 className="w-3 h-3 text-muted-foreground shrink-0 animate-spin" />
              ) : isSaved ? (
                <Cloud className="w-3 h-3 text-muted-foreground shrink-0" />
              ) : (
                <CloudOff className="w-3 h-3 text-muted-foreground shrink-0" />
              )}
            </span>
            <span
              ref={setPaneDragRef}
              {...paneDragAttributes}
              {...paneDragListeners}
              className={`text-sm font-medium truncate ${canDragPane ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              {initialTitle}
            </span>
            <button onClick={() => setIsEditing(true)} className="p-1 hover:bg-muted rounded">
              <Edit2 className="w-3 h-3 text-muted-foreground" />
            </button>
            <span className="text-xs text-muted-foreground ml-auto">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </span>
          </>
        )}
      </div>

      {/* Content */}
      <PlaylistContent
        paneId={paneId}
        tracks={tracks}
        isTrackDragging={isTrackDragging}
        isReorderDragging={isReorderDragging}
        activeIndex={sourcePaneId === paneId ? queueCurrentIndex : -1}
        onPlay={handlePlay}
        onRemove={handleRemove}
      />

      {/* Footer */}
      {tracks.length > 0 && (
        <div className="px-3 py-2 border-t flex items-center gap-2">
          <button
            onClick={() => setQueue(tracks, 0, paneId)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <Play className="w-3 h-3" />
            Play all
          </button>
        </div>
      )}
    </div>
  )
}
