import { useQueueStore } from '../../stores/queue'
import { usePlayerStore } from '../../stores/player'
import { useSettingsStore } from '../../stores/settings'
import { Play, Pause, X, ListOrdered } from 'lucide-react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useDragContext, QueueTrackDragData } from '../../contexts/DndContext'
import { PaneTitleBar } from './PaneTitleBar'
import type { Track } from '../../types/api'

function formatDuration(ms?: number): string {
  if (!ms) return '--:--'
  const seconds = Math.floor(ms / 1000)
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Insert zone for dropping external tracks at specific positions
function QueueInsertZone({ index, isActive }: { index: number; isActive: boolean }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `queue-drop-index-${index}`,
    data: { type: 'queue-drop-zone', index },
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

interface QueueTrackRowProps {
  track: Track
  type: 'history' | 'current' | 'queued'
  index: number // Index in the queue items array
  isCondensed: boolean
  isReorderActive: boolean
  onPlay?: () => void
  onRemove?: () => void
}

function QueueTrackRow({ track, type, index, isCondensed, isReorderActive, onPlay, onRemove }: QueueTrackRowProps) {
  const { isPlaying, toggle } = usePlayerStore()
  const isCurrent = type === 'current'
  const isDraggable = type === 'queued' // Only upcoming tracks can be dragged

  const dragData: QueueTrackDragData = { type: 'queue-track', track, index }
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `queue-track-${index}`,
    data: dragData,
    disabled: !isDraggable,
  })

  // Drop zone for reordering within queue
  const { setNodeRef: setReorderDropRef, isOver: isOverReorder } = useDroppable({
    id: `queue-reorder-${index}`,
    data: { type: 'queue-reorder-zone', index },
    disabled: !isDraggable,
  })

  const showBorder = isOverReorder && isReorderActive

  return (
    <div
      ref={(node) => {
        setDragRef(node)
        setReorderDropRef(node)
      }}
      {...(isDraggable ? attributes : {})}
      {...(isDraggable ? listeners : {})}
      className={`flex items-center gap-2 px-2 rounded group ${isCondensed ? 'py-1' : 'py-1.5'} ${
        isCurrent
          ? 'bg-foreground/10 font-medium'
          : type === 'history'
            ? 'opacity-50'
            : 'hover:bg-muted/50'
      } ${isDraggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-50' : ''} ${showBorder ? 'border-t-2 border-primary' : ''}`}
    >
      {/* Play/Pause or indicator */}
      <div className={`flex items-center justify-center shrink-0 ${isCondensed ? 'w-4 h-4' : 'w-5 h-5'}`}>
        {isCurrent ? (
          <button onClick={toggle} className="hover:opacity-70">
            {isPlaying ? (
              <Pause className={isCondensed ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            ) : (
              <Play className={`ml-0.5 ${isCondensed ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
            )}
          </button>
        ) : type === 'queued' && onPlay ? (
          <button
            onClick={onPlay}
            className="opacity-0 group-hover:opacity-100 hover:opacity-70"
          >
            <Play className={`ml-0.5 ${isCondensed ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
          </button>
        ) : (
          <span className="text-[10px] text-muted-foreground">
            {type === 'history' ? '↑' : ''}
          </span>
        )}
      </div>

      {isCondensed ? (
        // Condensed view: everything on one line
        <>
          <div className="flex-1 min-w-0 truncate text-[12px]">
            {track.title || track.file_name}
          </div>
          <div className="text-[11px] text-muted-foreground truncate max-w-[100px]">
            {track.artist || '—'}
          </div>
          <span className="text-[11px] text-muted-foreground tabular-nums w-10 text-right shrink-0">
            {formatDuration(track.duration_ms)}
          </span>
        </>
      ) : (
        // Full view: title and artist on separate lines
        <>
          <div className="flex-1 min-w-0">
            <div className="text-sm truncate">{track.title || track.file_name}</div>
            <div className="text-xs text-muted-foreground truncate">{track.artist || '—'}</div>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums shrink-0">
            {formatDuration(track.duration_ms)}
          </span>
        </>
      )}

      {/* Remove button for queued tracks */}
      {type === 'queued' && onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-muted rounded"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  )
}

interface QueuePaneProps {
  paneId?: string
}

export function QueuePane({ paneId = 'queue' }: QueuePaneProps) {
  const { items, currentIndex, history } = useQueueStore()
  const { trackViewMode } = useSettingsStore()
  const { activeItem } = useDragContext()
  const isCondensed = trackViewMode === 'condensed'

  const currentTrack = items[currentIndex]
  const upcomingTracks = items.slice(currentIndex + 1)
  const recentHistory = history.slice(-3)

  // Determine drag states - track or playlist-track can be dropped on queue
  const isTrackDragging = activeItem?.type === 'track' || activeItem?.type === 'playlist-track'
  const isQueueReorderDragging = activeItem?.type === 'queue-track'

  // Drop zone at end - handles both reordering and external track drops
  const { setNodeRef: setEndDropRef, isOver: isOverEnd } = useDroppable({
    id: `queue-drop-index-${items.length}`,
    data: { type: 'queue-drop-zone', index: items.length },
  })

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      <PaneTitleBar
        paneId={paneId}
        title="Queue"
        icon={<ListOrdered className="w-4 h-4 text-muted-foreground" />}
      >
        <span className="text-xs text-muted-foreground">
          {upcomingTracks.length} upcoming
        </span>
      </PaneTitleBar>

      {/* Content */}
      <div className="flex-1 flex flex-col overflow-auto scrollbar-thin p-1">
        {/* History section */}
        {recentHistory.length > 0 && (
          <div className="mb-1 shrink-0">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide px-2 py-1">
              History
            </div>
            {recentHistory.map((track, i) => (
              <QueueTrackRow
                key={`history-${i}`}
                track={track}
                type="history"
                index={-1}
                isCondensed={isCondensed}
                isReorderActive={false}
              />
            ))}
          </div>
        )}

        {/* Now playing */}
        {currentTrack && (
          <div className="mb-1 shrink-0">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide px-2 py-1">
              Now Playing
            </div>
            <QueueTrackRow
              track={currentTrack}
              type="current"
              index={currentIndex}
              isCondensed={isCondensed}
              isReorderActive={false}
            />
          </div>
        )}

        {/* Upcoming */}
        {upcomingTracks.length > 0 && (
          <div className="shrink-0">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide px-2 py-1">
              Up Next
            </div>
            {upcomingTracks.map((track, i) => {
              const actualIndex = currentIndex + 1 + i
              return (
                <div key={`upcoming-${actualIndex}`}>
                  <QueueInsertZone index={actualIndex} isActive={isTrackDragging} />
                  <QueueTrackRow
                    track={track}
                    type="queued"
                    index={actualIndex}
                    isCondensed={isCondensed}
                    isReorderActive={isQueueReorderDragging}
                    onPlay={() => useQueueStore.getState().skipTo(actualIndex)}
                    onRemove={() => {
                      const { items: queueItems } = useQueueStore.getState()
                      const newItems = queueItems.filter((_, idx) => idx !== actualIndex)
                      useQueueStore.setState({ items: newItems })
                    }}
                  />
                </div>
              )
            })}
          </div>
        )}

        {/* Bottom drop zone - always visible, handles external drops (append) and reordering */}
        <div
          ref={setEndDropRef}
          className={`mx-1 rounded transition-all flex-1 min-h-[60px] flex items-center justify-center ${
            (isQueueReorderDragging || isTrackDragging) && isOverEnd
              ? 'bg-primary/30'
              : ''
          }`}
        >
          {!currentTrack && upcomingTracks.length === 0 && !(isTrackDragging && isOverEnd) && (
            <div className="text-center p-4">
              <div className="text-sm text-muted-foreground mb-2">Queue is empty</div>
              <div className="text-xs text-muted-foreground">Drag tracks here to add to queue</div>
            </div>
          )}
          {isTrackDragging && isOverEnd && (
            <div className="text-sm text-muted-foreground">Drop to add to queue</div>
          )}
        </div>
      </div>
    </div>
  )
}
