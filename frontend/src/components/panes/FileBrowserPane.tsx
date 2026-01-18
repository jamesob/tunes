import { useState, useEffect, useRef } from 'react'
import { Folder, FileAudio, ChevronRight, ChevronLeft, Play, ListPlus, ListEnd, RefreshCw, ListMusic, Plus } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useBrowse, usePlaylists, useCollections } from '../../api/hooks'
import { usePlayerStore } from '../../stores/player'
import { useQueueStore } from '../../stores/queue'
import { usePanesStore } from '../../stores/panes'
import { useDragContext, TrackDragData, PaneDragData } from '../../contexts/DndContext'
import { api } from '../../api/client'
import { ContextMenu, type ContextMenuItem } from '../ui/ContextMenu'
import type { BrowseItem, Track } from '../../types/api'

interface FileBrowserPaneProps {
  paneId: string
  title?: string
}

function DraggableFileItem({
  item,
  paneId,
  index,
  track,
  allTracks,
  onClick,
}: {
  item: BrowseItem
  paneId: string
  index: number
  track: Track | null
  allTracks: Track[]
  onClick: () => void
}) {
  const { setQueue, queueNext, queueAppend } = useQueueStore()
  const { data: playlistsData } = usePlaylists()
  const mouseDownPosRef = useRef({ x: 0, y: 0 })

  const dragData: TrackDragData | null = track ? {
    type: 'track',
    track,
    sourcePaneId: paneId,
    sourceIndex: index,
  } : null

  const {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
  } = useDraggable({
    id: `filebrowser-track-${paneId}-${item.track_id}-${index}`,
    data: dragData || undefined,
    disabled: !track,
  })

  const handleRescan = async () => {
    if (track) {
      try {
        await api.rescanTrack(track.id)
      } catch (err) {
        console.error('Failed to rescan track:', err)
      }
    }
  }

  const handleAddToPlaylist = async (playlistId: number) => {
    if (track) {
      try {
        await api.addPlaylistTrack(playlistId, track.id)
      } catch (err) {
        console.error('Failed to add track to playlist:', err)
      }
    }
  }

  const playlistSubmenu: ContextMenuItem[] = playlistsData?.playlists?.map((playlist) => ({
    label: playlist.name,
    icon: <ListMusic className="w-4 h-4" />,
    onClick: () => handleAddToPlaylist(playlist.id),
  })) || []

  playlistSubmenu.push({
    label: 'New Playlist...',
    icon: <Plus className="w-4 h-4" />,
    onClick: () => {
      if (track) {
        const name = `Playlist ${Date.now()}`
        api.createPlaylist(name).then((newPlaylist) => {
          api.addPlaylistTrack(newPlaylist.id, track.id)
        })
      }
    },
  })

  const contextMenuItems: ContextMenuItem[] = track ? [
    {
      label: 'Play',
      icon: <Play className="w-4 h-4" />,
      onClick: () => {
        const trackIndex = allTracks.findIndex(t => t.id === track.id)
        setQueue(allTracks, trackIndex >= 0 ? trackIndex : 0)
      },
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
  ] : []

  const handleMouseDown = (e: React.MouseEvent) => {
    mouseDownPosRef.current = { x: e.clientX, y: e.clientY }
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    const dx = Math.abs(e.clientX - mouseDownPosRef.current.x)
    const dy = Math.abs(e.clientY - mouseDownPosRef.current.y)
    const wasDragging = dx > 5 || dy > 5 || isDragging

    if (!wasDragging && e.button === 0) {
      onClick()
    }
  }

  return (
    <ContextMenu items={contextMenuItems}>
      <div
        ref={setNodeRef}
        {...(track ? { ...attributes, ...listeners } : {})}
        className={`flex items-center gap-2 px-3 py-1.5 hover:bg-muted select-none ${
          isDragging ? 'opacity-50' : ''
        } ${track ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
      >
        <FileAudio className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="text-sm truncate">{item.name}</span>
      </div>
    </ContextMenu>
  )
}

function DroppableFolderItem({
  item,
  paneId,
  onClick,
  isTrackDragging,
  allTracks,
}: {
  item: BrowseItem
  paneId: string
  onClick: () => void
  isTrackDragging: boolean
  allTracks: Track[]
}) {
  const { setQueue, queueNext, queueAppend } = useQueueStore()
  const { setNodeRef, isOver } = useDroppable({
    id: `filebrowser-drop-${encodeURIComponent(item.path)}`,
    data: { type: 'filebrowser-drop-zone', paneId, path: item.path },
  })

  const handlePlayAll = () => {
    if (allTracks.length > 0) {
      setQueue(allTracks, 0)
    }
  }

  const handleQueueAll = () => {
    allTracks.forEach(track => queueAppend(track))
  }

  const handlePlayAllNext = () => {
    // Add in reverse order so they appear in the correct order
    for (let i = allTracks.length - 1; i >= 0; i--) {
      queueNext(allTracks[i])
    }
  }

  const handleRescan = async () => {
    try {
      await api.rescanPath(item.path)
    } catch (err) {
      console.error('Failed to rescan folder:', err)
    }
  }

  const contextMenuItems: ContextMenuItem[] = [
    {
      label: 'Play All',
      icon: <Play className="w-4 h-4" />,
      onClick: handlePlayAll,
      disabled: allTracks.length === 0,
    },
    {
      label: 'Play All Next',
      icon: <ListPlus className="w-4 h-4" />,
      onClick: handlePlayAllNext,
      disabled: allTracks.length === 0,
    },
    {
      label: 'Add All to Queue',
      icon: <ListEnd className="w-4 h-4" />,
      onClick: handleQueueAll,
      disabled: allTracks.length === 0,
    },
    {
      label: 'Rescan Metadata',
      icon: <RefreshCw className="w-4 h-4" />,
      onClick: handleRescan,
    },
  ]

  return (
    <ContextMenu items={contextMenuItems}>
      <div
        ref={setNodeRef}
        className={`flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer transition-colors ${
          isTrackDragging && isOver ? 'bg-primary/20 ring-2 ring-primary ring-inset' : ''
        }`}
        onClick={onClick}
      >
        <Folder className={`w-4 h-4 shrink-0 ${isOver ? 'text-primary' : 'text-muted-foreground'}`} />
        <span className="text-sm truncate">{item.name}</span>
        <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0" />
      </div>
    </ContextMenu>
  )
}

export function FileBrowserPane({ paneId, title = 'Files' }: FileBrowserPaneProps) {
  const [path, setPath] = useState('/')
  const [collection, setCollection] = useState<string | undefined>(undefined)
  const [trackCache, setTrackCache] = useState<Record<number, Track>>({})
  const { data, isLoading } = useBrowse(path, collection)
  const { data: collectionsData } = useCollections()
  usePlayerStore()
  const { setQueue } = useQueueStore()
  const { activeItem } = useDragContext()

  const isTrackDragging = activeItem?.type === 'track'
  const hasMultipleCollections = (collectionsData?.collections?.length || 0) > 1

  // Pane dragging
  const { panes } = usePanesStore()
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
    disabled: !canDragPane,
  })

  // Preload tracks for dragging
  useEffect(() => {
    if (!data?.items) return
    const trackIds = data.items
      .filter((item) => !item.is_dir && item.track_id)
      .map((item) => item.track_id!)
      .filter((id) => !trackCache[id])

    if (trackIds.length === 0) return

    Promise.all(trackIds.map((id) => api.getTrack(id))).then((tracks) => {
      const newCache: Record<number, Track> = {}
      tracks.forEach((track) => {
        newCache[track.id] = track
      })
      setTrackCache((prev) => ({ ...prev, ...newCache }))
    })
  }, [data?.items])

  const navigateTo = (newPath: string) => {
    setPath(newPath)
  }

  const goUp = () => {
    const parts = path.split('/').filter(Boolean)
    parts.pop()
    setPath('/' + parts.join('/'))
  }

  const handleCollectionChange = (newCollection: string) => {
    setCollection(newCollection || undefined)
    setPath('/')
  }

  const handleItemClick = async (item: BrowseItem) => {
    if (item.is_dir) {
      navigateTo(item.path)
    } else if (item.track_id) {
      const track = trackCache[item.track_id] || await api.getTrack(item.track_id)
      const audioItems = data?.items.filter((i) => !i.is_dir && i.track_id) || []
      const tracks = await Promise.all(
        audioItems.map((i) => trackCache[i.track_id!] || api.getTrack(i.track_id!))
      )
      const index = tracks.findIndex((t) => t.id === track.id)
      setQueue(tracks, index >= 0 ? index : 0)
    }
  }

  const pathParts = path.split('/').filter(Boolean)

  // Get all tracks in current directory for folder context menus
  const allTracksInDir = data?.items
    .filter((i) => !i.is_dir && i.track_id && trackCache[i.track_id!])
    .map((i) => trackCache[i.track_id!]) || []

  // Parent directory drop zone
  const { setNodeRef: setParentDropRef, isOver: isOverParent } = useDroppable({
    id: `filebrowser-drop-${encodeURIComponent(path === '/' ? '/' : path.split('/').slice(0, -1).join('/') || '/')}`,
    data: { type: 'filebrowser-drop-zone', paneId, path: path === '/' ? '/' : path.split('/').slice(0, -1).join('/') || '/' },
    disabled: path === '/',
  })

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      {/* Header */}
      <div className={`flex items-center gap-2 px-3 py-2 border-b shrink-0 ${isPaneDragging ? 'opacity-50' : ''}`}>
        <button
          ref={setParentDropRef}
          onClick={goUp}
          disabled={path === '/'}
          className={`p-1 hover:bg-muted rounded disabled:opacity-30 transition-colors ${
            isTrackDragging && isOverParent && path !== '/' ? 'bg-primary/20 ring-2 ring-primary' : ''
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span
          ref={setPaneDragRef}
          {...paneDragAttributes}
          {...paneDragListeners}
          className={`text-sm font-medium truncate ${canDragPane ? 'cursor-grab active:cursor-grabbing' : ''}`}
        >
          {title}
        </span>
        {hasMultipleCollections && (
          <select
            value={collection || ''}
            onChange={(e) => handleCollectionChange(e.target.value)}
            className="text-xs bg-muted rounded px-1.5 py-0.5 border-0 text-muted-foreground hover:bg-accent cursor-pointer"
          >
            {collectionsData?.collections?.map((c) => (
              <option key={c.path} value={c.path}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <span className="text-xs text-muted-foreground truncate ml-auto font-mono">
          /{pathParts.join('/')}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto scrollbar-thin">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : data?.items.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            Empty directory
          </div>
        ) : (
          <div className="py-1">
            {data?.items.map((item, index) => (
              item.is_dir ? (
                <DroppableFolderItem
                  key={item.path}
                  item={item}
                  paneId={paneId}
                  onClick={() => handleItemClick(item)}
                  isTrackDragging={isTrackDragging}
                  allTracks={allTracksInDir}
                />
              ) : (
                <DraggableFileItem
                  key={item.path}
                  item={item}
                  paneId={paneId}
                  index={index}
                  track={item.track_id ? trackCache[item.track_id] || null : null}
                  allTracks={allTracksInDir}
                  onClick={() => handleItemClick(item)}
                />
              )
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
