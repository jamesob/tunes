import { useDraggable } from '@dnd-kit/core'
import { usePanesStore } from '../../stores/panes'
import type { PaneDragData } from '../../contexts/DndContext'

interface PaneTitleBarProps {
  paneId: string
  title: string
  icon?: React.ReactNode
  children?: React.ReactNode
}

export function PaneTitleBar({ paneId, title, icon, children }: PaneTitleBarProps) {
  const { panes } = usePanesStore()
  const canDrag = panes.length > 1

  const dragData: PaneDragData = {
    type: 'pane',
    paneId,
  }

  const {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
  } = useDraggable({
    id: `pane-drag-${paneId}`,
    data: dragData,
    disabled: !canDrag,
  })

  return (
    <div className={`flex items-center gap-2 px-3 py-2 border-b shrink-0 ${isDragging ? 'opacity-50' : ''}`}>
      {/* Draggable title area */}
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        className={`flex items-center gap-2 min-w-0 ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        {icon}
        <span className="text-sm font-medium truncate">{title}</span>
      </div>
      {/* Non-draggable children (buttons, etc) */}
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  )
}
