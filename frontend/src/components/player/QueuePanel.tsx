import { useState } from 'react'
import { X, Play, Trash2, GripVertical, History, ListMusic } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQueueStore } from '../../stores/queue'
import { usePlayerStore } from '../../stores/player'
import type { Track } from '../../types/api'

interface QueuePanelProps {
  open: boolean
  onClose: () => void
}

type Tab = 'queue' | 'history'

function SortableTrack({ track, index, onPlay }: { track: Track; index: number; onPlay: () => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: `queue-${track.id}-${index}` })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer group"
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-0.5 -ml-1 text-muted-foreground opacity-0 group-hover:opacity-100"
      >
        <GripVertical className="w-3 h-3" />
      </button>
      <span className="w-5 text-xs text-muted-foreground text-center">
        {index + 1}
      </span>
      <div className="flex-1 min-w-0" onClick={onPlay}>
        <div className="text-sm truncate">{track.title || track.file_name}</div>
        <div className="text-xs text-muted-foreground truncate">
          {track.artist || 'Unknown Artist'}
        </div>
      </div>
      <Play className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100" onClick={onPlay} />
    </div>
  )
}

export function QueuePanel({ open, onClose }: QueuePanelProps) {
  const [tab, setTab] = useState<Tab>('queue')
  const { items, currentIndex, skipTo, clear, reorder, history } = useQueueStore()
  const currentTrack = usePlayerStore((s) => s.currentTrack)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  if (!open) return null

  const upNext = items.slice(currentIndex + 1)
  const sortableIds = upNext.map((t, i) => `queue-${t.id}-${i}`)

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = sortableIds.indexOf(active.id as string)
      const newIndex = sortableIds.indexOf(over.id as string)
      if (oldIndex !== -1 && newIndex !== -1) {
        // Convert to actual queue indices (offset by currentIndex + 1)
        reorder(currentIndex + 1 + oldIndex, currentIndex + 1 + newIndex)
      }
    }
  }

  return (
    <div className="absolute bottom-full right-0 mb-2 w-80 bg-background border rounded-lg shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b">
        <div className="flex gap-1">
          <button
            onClick={() => setTab('queue')}
            className={`px-2 py-1 text-xs rounded ${tab === 'queue' ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
          >
            <ListMusic className="w-3 h-3 inline mr-1" />
            Queue
          </button>
          <button
            onClick={() => setTab('history')}
            className={`px-2 py-1 text-xs rounded ${tab === 'history' ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
          >
            <History className="w-3 h-3 inline mr-1" />
            History
          </button>
        </div>
        <div className="flex items-center gap-1">
          {tab === 'queue' && items.length > 0 && (
            <button
              onClick={clear}
              className="p-1 hover:bg-muted rounded text-muted-foreground"
              title="Clear queue"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Now playing */}
      {currentTrack && tab === 'queue' && (
        <div className="px-3 py-2 border-b bg-muted/50">
          <div className="text-xs text-muted-foreground mb-1">Now Playing</div>
          <div className="text-sm truncate">{currentTrack.title || currentTrack.file_name}</div>
          <div className="text-xs text-muted-foreground truncate">
            {currentTrack.artist || 'Unknown Artist'}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="max-h-64 overflow-auto">
        {tab === 'queue' ? (
          upNext.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Queue is empty
            </div>
          ) : (
            <>
              <div className="px-3 py-1.5 text-xs text-muted-foreground border-b">
                Up Next ({upNext.length})
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                  {upNext.map((track, idx) => (
                    <SortableTrack
                      key={`${track.id}-${idx}`}
                      track={track}
                      index={idx}
                      onPlay={() => skipTo(currentIndex + 1 + idx)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </>
          )
        ) : (
          history.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No history yet
            </div>
          ) : (
            <>
              <div className="px-3 py-1.5 text-xs text-muted-foreground border-b">
                Recently Played ({history.length})
              </div>
              {[...history].reverse().map((track, idx) => (
                <div
                  key={`history-${track.id}-${idx}`}
                  className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer group"
                >
                  <span className="w-5 text-xs text-muted-foreground text-center">
                    {history.length - idx}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{track.title || track.file_name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {track.artist || 'Unknown Artist'}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )
        )}
      </div>
    </div>
  )
}
