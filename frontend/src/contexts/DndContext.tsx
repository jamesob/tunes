import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import {
  DndContext as DndKitContext,
  DragOverlay,
  pointerWithin,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
  UniqueIdentifier,
  CollisionDetection,
} from '@dnd-kit/core'
import {
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { FileAudio, GripVertical } from 'lucide-react'
import type { Track } from '../types/api'

export type DragItemType = 'track' | 'pane' | 'playlist-track' | 'queue-track'

export interface TrackDragData {
  type: 'track'
  track: Track
  sourcePaneId: string
  sourceIndex: number
}

export interface PaneDragData {
  type: 'pane'
  paneId: string
}

export interface PlaylistTrackDragData {
  type: 'playlist-track'
  track: Track
  paneId: string
  index: number
}

export interface QueueTrackDragData {
  type: 'queue-track'
  track: Track
  index: number // Index in the queue items array
}

export type DragData = TrackDragData | PaneDragData | PlaylistTrackDragData | QueueTrackDragData

interface DndContextValue {
  activeItem: DragData | null
  overId: UniqueIdentifier | null
}

const DragContext = createContext<DndContextValue>({ activeItem: null, overId: null })

export function useDragContext() {
  return useContext(DragContext)
}

interface DndProviderProps {
  children: ReactNode
  onPaneReorder?: (activeId: string, overId: string) => void
  onTrackDropOnPlaylist?: (track: Track, targetPaneId: string, insertIndex: number) => void
  onTrackDropOnFileBrowser?: (track: Track, targetPath: string) => void
  onPlaylistTrackReorder?: (paneId: string, fromIndex: number, toIndex: number) => void
  onTrackDropOnQueue?: (track: Track, insertIndex?: number) => void
  onQueueTrackReorder?: (fromIndex: number, toIndex: number) => void
}

const customCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args)
  if (pointerCollisions.length > 0) {
    return pointerCollisions
  }
  return rectIntersection(args)
}

export function DndProvider({
  children,
  onPaneReorder,
  onTrackDropOnPlaylist,
  onTrackDropOnFileBrowser,
  onPlaylistTrackReorder,
  onTrackDropOnQueue,
  onQueueTrackReorder,
}: DndProviderProps) {
  const [activeItem, setActiveItem] = useState<DragData | null>(null)
  const [overId, setOverId] = useState<UniqueIdentifier | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as DragData | undefined
    if (data) {
      setActiveItem(data)
    }
  }, [])

  const handleDragOver = useCallback((event: DragOverEvent) => {
    setOverId(event.over?.id ?? null)
  }, [])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    setActiveItem(null)
    setOverId(null)

    if (!over) return

    const activeData = active.data.current as DragData | undefined
    if (!activeData) return

    if (activeData.type === 'pane') {
      const activePaneId = activeData.paneId
      const overIdStr = over.id as string
      // Extract pane ID from drop target (could be "pane-drop-{id}" or just "{id}")
      const overPaneId = overIdStr.startsWith('pane-drop-')
        ? overIdStr.replace('pane-drop-', '')
        : overIdStr
      if (activePaneId !== overPaneId) {
        onPaneReorder?.(activePaneId, overPaneId)
      }
    } else if (activeData.type === 'track') {
      const overId = over.id as string

      if (overId.startsWith('playlist-drop-')) {
        const targetPaneId = overId.replace('playlist-drop-', '').split('-index-')[0]
        const indexMatch = overId.match(/-index-(\d+)$/)
        const insertIndex = indexMatch ? parseInt(indexMatch[1], 10) : -1
        onTrackDropOnPlaylist?.(activeData.track, targetPaneId, insertIndex)
      } else if (overId.startsWith('filebrowser-drop-')) {
        const targetPath = overId.replace('filebrowser-drop-', '')
        onTrackDropOnFileBrowser?.(activeData.track, decodeURIComponent(targetPath))
      } else if (overId === 'queue-pane-drop') {
        onTrackDropOnQueue?.(activeData.track)
      } else if (overId.startsWith('queue-drop-index-')) {
        const insertIndex = parseInt(overId.replace('queue-drop-index-', ''), 10)
        onTrackDropOnQueue?.(activeData.track, insertIndex)
      }
    } else if (activeData.type === 'playlist-track') {
      const overId = over.id as string

      if (overId.startsWith('playlist-reorder-')) {
        // playlist-reorder-{paneId}-{index}
        const parts = overId.replace('playlist-reorder-', '').split('-')
        const targetIndex = parseInt(parts.pop()!, 10)
        const targetPaneId = parts.join('-')

        if (targetPaneId === activeData.paneId && activeData.index !== targetIndex) {
          onPlaylistTrackReorder?.(activeData.paneId, activeData.index, targetIndex)
        }
      } else if (overId.startsWith('queue-drop-index-')) {
        // Dropping playlist track on queue - add to queue
        const insertIndex = parseInt(overId.replace('queue-drop-index-', ''), 10)
        onTrackDropOnQueue?.(activeData.track, insertIndex)
      } else if (overId.startsWith('playlist-drop-')) {
        // Dropping playlist track on another playlist
        const targetPaneId = overId.replace('playlist-drop-', '').split('-index-')[0]
        const indexMatch = overId.match(/-index-(\d+)$/)
        const insertIndex = indexMatch ? parseInt(indexMatch[1], 10) : -1
        // Only allow cross-playlist drops (not dropping on same playlist)
        if (targetPaneId !== activeData.paneId) {
          onTrackDropOnPlaylist?.(activeData.track, targetPaneId, insertIndex)
        }
      }
    } else if (activeData.type === 'queue-track') {
      const overId = over.id as string

      if (overId.startsWith('queue-reorder-')) {
        const targetIndex = parseInt(overId.replace('queue-reorder-', ''), 10)
        if (activeData.index !== targetIndex) {
          onQueueTrackReorder?.(activeData.index, targetIndex)
        }
      } else if (overId.startsWith('queue-drop-index-')) {
        // Also handle queue-drop-index- for reordering (end drop zone uses this ID)
        const targetIndex = parseInt(overId.replace('queue-drop-index-', ''), 10)
        if (activeData.index !== targetIndex) {
          onQueueTrackReorder?.(activeData.index, targetIndex)
        }
      }
    }
  }, [onPaneReorder, onTrackDropOnPlaylist, onTrackDropOnFileBrowser, onPlaylistTrackReorder, onTrackDropOnQueue, onQueueTrackReorder])

  const handleDragCancel = useCallback(() => {
    setActiveItem(null)
    setOverId(null)
  }, [])

  return (
    <DragContext.Provider value={{ activeItem, overId }}>
      <DndKitContext
        sensors={sensors}
        collisionDetection={customCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        {children}
        <DragOverlay dropAnimation={null}>
          {activeItem?.type === 'track' && (
            <TrackDragPreview track={activeItem.track} />
          )}
          {activeItem?.type === 'pane' && (
            <PaneDragPreview />
          )}
        </DragOverlay>
      </DndKitContext>
    </DragContext.Provider>
  )
}

function TrackDragPreview({ track }: { track: Track }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-background border rounded shadow-lg max-w-[300px]">
      <FileAudio className="w-4 h-4 text-muted-foreground shrink-0" />
      <div className="min-w-0">
        <div className="text-sm font-medium truncate">{track.title || track.file_name}</div>
        <div className="text-xs text-muted-foreground truncate">{track.artist || 'Unknown Artist'}</div>
      </div>
    </div>
  )
}

function PaneDragPreview() {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-background border rounded shadow-lg">
      <GripVertical className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm">Moving pane...</span>
    </div>
  )
}
