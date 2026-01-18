import { useCallback, useState, useRef, useEffect } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { PaneRenderer } from './PaneRenderer'
import { PaneConfig } from '../../stores/panes'
import { useDragContext } from '../../contexts/DndContext'

interface PaneGridProps {
  panes: PaneConfig[]
}

interface ResizeState {
  isResizing: boolean
  direction: 'horizontal' | 'vertical'
  index: number
  startPos: number
  startSizes: number[]
}

export function PaneGrid({ panes }: PaneGridProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [colSizes, setColSizes] = useState<number[]>([])
  const [rowSizes, setRowSizes] = useState<number[]>([])
  const [resizeState, setResizeState] = useState<ResizeState | null>(null)

  const { cols, rows } = getGridDimensions(panes.length)

  useEffect(() => {
    if (colSizes.length !== cols) {
      setColSizes(Array(cols).fill(100 / cols))
    }
    if (rowSizes.length !== rows) {
      setRowSizes(Array(rows).fill(100 / rows))
    }
  }, [cols, rows, colSizes.length, rowSizes.length])

  const handleResizeStart = useCallback(
    (e: React.MouseEvent, direction: 'horizontal' | 'vertical', index: number) => {
      e.preventDefault()
      const sizes = direction === 'horizontal' ? colSizes : rowSizes
      setResizeState({
        isResizing: true,
        direction,
        index,
        startPos: direction === 'horizontal' ? e.clientX : e.clientY,
        startSizes: [...sizes],
      })
    },
    [colSizes, rowSizes]
  )

  useEffect(() => {
    if (!resizeState?.isResizing) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current || !resizeState) return

      const container = containerRef.current
      const containerRect = container.getBoundingClientRect()
      const containerSize = resizeState.direction === 'horizontal'
        ? containerRect.width
        : containerRect.height

      const delta = resizeState.direction === 'horizontal'
        ? e.clientX - resizeState.startPos
        : e.clientY - resizeState.startPos

      const deltaPercent = (delta / containerSize) * 100
      const newSizes = [...resizeState.startSizes]

      const minSize = 15
      const newSize1 = resizeState.startSizes[resizeState.index] + deltaPercent
      const newSize2 = resizeState.startSizes[resizeState.index + 1] - deltaPercent

      if (newSize1 >= minSize && newSize2 >= minSize) {
        newSizes[resizeState.index] = newSize1
        newSizes[resizeState.index + 1] = newSize2

        if (resizeState.direction === 'horizontal') {
          setColSizes(newSizes)
        } else {
          setRowSizes(newSizes)
        }
      }
    }

    const handleMouseUp = () => {
      setResizeState(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [resizeState])

  const gridTemplateColumns = colSizes.length > 0
    ? colSizes.map(s => `${s}%`).join(' ')
    : `repeat(${cols}, 1fr)`
  const gridTemplateRows = rowSizes.length > 0
    ? rowSizes.map(s => `${s}%`).join(' ')
    : `repeat(${rows}, 1fr)`

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full"
      style={{
        display: 'grid',
        gridTemplateColumns,
        gridTemplateRows,
        gap: '8px',
      }}
    >
      {panes.map((pane) => (
        <DroppablePane key={pane.id} pane={pane}>
          <PaneRenderer pane={pane} />
        </DroppablePane>
      ))}

      {/* Horizontal resize handles (between columns) */}
      {Array.from({ length: cols - 1 }).map((_, i) => {
        const leftPercent = colSizes.slice(0, i + 1).reduce((a, b) => a + b, 0)
        return (
          <div
            key={`h-resize-${i}`}
            className="absolute top-0 bottom-0 w-2 cursor-col-resize z-10 group"
            style={{ left: `calc(${leftPercent}% - 4px)` }}
            onMouseDown={(e) => handleResizeStart(e, 'horizontal', i)}
          >
            <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-transparent group-hover:bg-primary/50 transition-colors" />
          </div>
        )
      })}

      {/* Vertical resize handles (between rows) */}
      {Array.from({ length: rows - 1 }).map((_, i) => {
        const topPercent = rowSizes.slice(0, i + 1).reduce((a, b) => a + b, 0)
        return (
          <div
            key={`v-resize-${i}`}
            className="absolute left-0 right-0 h-2 cursor-row-resize z-10 group"
            style={{ top: `calc(${topPercent}% - 4px)` }}
            onMouseDown={(e) => handleResizeStart(e, 'vertical', i)}
          >
            <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-transparent group-hover:bg-primary/50 transition-colors" />
          </div>
        )
      })}
    </div>
  )
}

function getGridDimensions(count: number): { cols: number; rows: number } {
  if (count <= 1) return { cols: 1, rows: 1 }
  if (count === 2) return { cols: 2, rows: 1 }
  if (count <= 4) return { cols: 2, rows: 2 }
  if (count <= 6) return { cols: 3, rows: 2 }
  return { cols: 3, rows: 3 }
}

interface DroppablePaneProps {
  pane: PaneConfig
  children: React.ReactNode
}

function DroppablePane({ pane, children }: DroppablePaneProps) {
  const { activeItem } = useDragContext()
  const isPaneDragging = activeItem?.type === 'pane'
  const isDraggingThis = isPaneDragging && activeItem.paneId === pane.id

  const { setNodeRef, isOver } = useDroppable({
    id: `pane-drop-${pane.id}`,
    data: { type: 'pane-target', paneId: pane.id },
    disabled: isDraggingThis,
  })

  return (
    <div
      ref={setNodeRef}
      className={`relative h-full transition-all ${
        isDraggingThis ? 'opacity-50 scale-95' : ''
      } ${isOver && isPaneDragging && !isDraggingThis ? 'ring-2 ring-primary rounded-lg' : ''}`}
    >
      {/* Drop preview overlay */}
      {isOver && isPaneDragging && !isDraggingThis && (
        <div className="absolute inset-0 bg-primary/10 rounded-lg z-10 pointer-events-none flex items-center justify-center">
          <span className="text-sm font-medium text-primary bg-background/90 px-3 py-1 rounded">
            Drop to swap
          </span>
        </div>
      )}
      {children}
    </div>
  )
}
