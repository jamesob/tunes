import { useRef } from 'react'
import { ListPlus, ListEnd, RefreshCw, ListMusic, Plus, Play } from 'lucide-react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Track } from '../../types/api'
import { usePlayerStore } from '../../stores/player'
import { useQueueStore } from '../../stores/queue'
import { useSettingsStore } from '../../stores/settings'
import { usePlaylists } from '../../api/hooks'
import { api } from '../../api/client'
import { ContextMenu, type ContextMenuItem } from '../ui/ContextMenu'
import { formatDuration } from '../../lib/utils'
import type { TrackDragData } from '../../contexts/DndContext'

interface TrackRowProps {
  track: Track
  index: number
  tracks: Track[]
  isActive?: boolean
  paneId?: string
  draggable?: boolean
}

export function TrackRow({ track, index, tracks, isActive, paneId = 'default', draggable = true }: TrackRowProps) {
  const { toggle } = usePlayerStore()
  const { setQueue, queueNext, queueAppend } = useQueueStore()
  const { trackViewMode } = useSettingsStore()
  const { data: playlistsData } = usePlaylists()
  const isDraggingRef = useRef(false)
  const mouseDownPosRef = useRef({ x: 0, y: 0 })
  const isCondensed = trackViewMode === 'condensed'

  const dragData: TrackDragData = {
    type: 'track',
    track,
    sourcePaneId: paneId,
    sourceIndex: index,
  }

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: `track-${paneId}-${track.id}-${index}`,
    data: dragData,
    disabled: !draggable,
  })

  const style = transform ? {
    transform: CSS.Transform.toString(transform),
  } : undefined

  const handlePlay = () => {
    if (isActive) {
      toggle()
    } else {
      setQueue(tracks, index)
    }
  }

  const handleRescan = async () => {
    try {
      await api.rescanTrack(track.id)
    } catch (err) {
      console.error('Failed to rescan track:', err)
    }
  }

  const handleAddToPlaylist = async (playlistId: number) => {
    try {
      await api.addPlaylistTrack(playlistId, track.id)
    } catch (err) {
      console.error('Failed to add track to playlist:', err)
    }
  }

  const displayTitle = track.title || track.file_name

  const playlistSubmenu: ContextMenuItem[] = playlistsData?.playlists?.map((playlist) => ({
    label: playlist.name,
    icon: <ListMusic className="w-4 h-4" />,
    onClick: () => handleAddToPlaylist(playlist.id),
  })) || []

  playlistSubmenu.push({
    label: 'New Playlist...',
    icon: <Plus className="w-4 h-4" />,
    onClick: () => {
      const name = `Playlist ${Date.now()}`
      api.createPlaylist(name).then((newPlaylist) => {
        api.addPlaylistTrack(newPlaylist.id, track.id)
      })
    },
  })

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: 'Play',
      icon: <Play className="w-4 h-4" />,
      onClick: () => setQueue(tracks, index),
    },
    {
      label: 'Play Next',
      icon: <ListPlus className="w-4 h-4" />,
      onClick: () => queueNext(track),
    },
    {
      label: 'Add to Queue',
      icon: <ListEnd className="w-4 h-4" />,
      onClick: () => queueAppend(track),
    },
    {
      label: 'Add to Playlist',
      icon: <ListMusic className="w-4 h-4" />,
      submenu: playlistSubmenu,
    },
    {
      label: 'Rescan Metadata',
      icon: <RefreshCw className="w-4 h-4" />,
      onClick: handleRescan,
    },
  ]

  // Handle click - play only if not dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    mouseDownPosRef.current = { x: e.clientX, y: e.clientY }
    isDraggingRef.current = false
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    // Check if mouse moved significantly (indicating a drag)
    const dx = Math.abs(e.clientX - mouseDownPosRef.current.x)
    const dy = Math.abs(e.clientY - mouseDownPosRef.current.y)
    const wasDragging = dx > 5 || dy > 5 || isDragging

    if (!wasDragging && e.button === 0) {
      handlePlay()
    }
  }

  return (
    <ContextMenu items={contextMenuItems}>
      <div
        ref={setNodeRef}
        style={style}
        {...(draggable ? { ...attributes, ...listeners } : {})}
        className={`group flex items-center gap-2 px-2 hover:bg-muted rounded select-none ${
          isCondensed ? 'py-1' : 'py-1.5'
        } ${isActive ? 'bg-muted' : ''} ${isDragging ? 'opacity-50' : ''} ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <div className={`w-6 text-center text-muted-foreground shrink-0 tabular-nums ${isCondensed ? 'text-[11px]' : 'text-xs'}`}>
          {index + 1}
        </div>

        {isCondensed ? (
          // Condensed view: everything on one line
          <>
            <div className={`flex-1 min-w-0 truncate ${isCondensed ? 'text-[12px]' : 'text-sm'} ${isActive ? 'font-medium' : ''}`}>
              {displayTitle}
            </div>
            <div className="text-[11px] text-muted-foreground truncate max-w-[120px]">
              {track.artist || '—'}
            </div>
            <div className="text-[11px] text-muted-foreground/70 truncate max-w-[100px] hidden md:block">
              {track.album || '—'}
            </div>
            <div className="text-[11px] text-muted-foreground tabular-nums w-10 text-right">
              {track.duration_ms ? formatDuration(track.duration_ms) : '—'}
            </div>
          </>
        ) : (
          // Full view: title and artist on separate lines
          <>
            <div className="flex-1 min-w-0">
              <div className={`text-sm truncate ${isActive ? 'text-foreground font-medium' : ''}`}>
                {displayTitle}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {track.artist || 'Unknown Artist'}
              </div>
            </div>

            <div className="text-xs text-muted-foreground hidden sm:block truncate max-w-[200px]">
              {track.album || '—'}
            </div>

            <div className="text-xs text-muted-foreground tabular-nums w-12 text-right">
              {track.duration_ms ? formatDuration(track.duration_ms) : '—'}
            </div>
          </>
        )}
      </div>
    </ContextMenu>
  )
}
