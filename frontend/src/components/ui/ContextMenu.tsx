import { useEffect, useRef, useState, ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

interface ContextMenuProps {
  children: ReactNode
  items: ContextMenuItem[]
}

export interface ContextMenuItem {
  label: string
  icon?: ReactNode
  onClick?: () => void
  danger?: boolean
  disabled?: boolean
  submenu?: ContextMenuItem[]
}

interface Position {
  x: number
  y: number
}

export function ContextMenu({ children, items }: ContextMenuProps) {
  const [position, setPosition] = useState<Position | null>(null)
  const [activeSubmenu, setActiveSubmenu] = useState<number | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    // Calculate position, ensuring menu stays within viewport
    let x = e.clientX
    let y = e.clientY

    // Adjust if too close to right edge
    if (x + 200 > window.innerWidth) {
      x = window.innerWidth - 200
    }

    // Adjust if too close to bottom
    if (y + 300 > window.innerHeight) {
      y = window.innerHeight - 300
    }

    setPosition({ x, y })
    setActiveSubmenu(null)
  }

  const handleClose = () => {
    setPosition(null)
    setActiveSubmenu(null)
  }

  useEffect(() => {
    if (!position) return

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        handleClose()
      }
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }

    const handleScroll = () => {
      handleClose()
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    window.addEventListener('scroll', handleScroll, true)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [position])

  return (
    <>
      <div onContextMenu={handleContextMenu}>{children}</div>

      {position && (
        <div
          ref={menuRef}
          className="fixed z-50 min-w-[160px] bg-background border rounded-md shadow-lg py-1"
          style={{ top: position.y, left: position.x }}
        >
          {items.map((item, index) => (
            <ContextMenuItemComponent
              key={index}
              item={item}
              index={index}
              activeSubmenu={activeSubmenu}
              setActiveSubmenu={setActiveSubmenu}
              onClose={handleClose}
            />
          ))}
        </div>
      )}
    </>
  )
}

interface ContextMenuItemComponentProps {
  item: ContextMenuItem
  index: number
  activeSubmenu: number | null
  setActiveSubmenu: (index: number | null) => void
  onClose: () => void
}

function ContextMenuItemComponent({
  item,
  index,
  activeSubmenu,
  setActiveSubmenu,
  onClose,
}: ContextMenuItemComponentProps) {
  const itemRef = useRef<HTMLButtonElement>(null)
  const hasSubmenu = item.submenu && item.submenu.length > 0
  const isSubmenuOpen = activeSubmenu === index && hasSubmenu

  const handleClick = () => {
    if (hasSubmenu) {
      setActiveSubmenu(activeSubmenu === index ? null : index)
    } else if (item.onClick && !item.disabled) {
      item.onClick()
      onClose()
    }
  }

  const handleMouseEnter = () => {
    if (hasSubmenu) {
      setActiveSubmenu(index)
    }
  }

  // Calculate submenu position
  const getSubmenuPosition = (): Position => {
    if (!itemRef.current) return { x: 0, y: 0 }
    const rect = itemRef.current.getBoundingClientRect()
    let x = rect.right
    let y = rect.top

    // Flip to left if too close to right edge
    if (x + 160 > window.innerWidth) {
      x = rect.left - 160
    }

    // Adjust if too close to bottom
    if (y + 200 > window.innerHeight) {
      y = window.innerHeight - 200
    }

    return { x, y }
  }

  const submenuPos = isSubmenuOpen ? getSubmenuPosition() : { x: 0, y: 0 }

  return (
    <div className="relative" onMouseEnter={handleMouseEnter}>
      <button
        ref={itemRef}
        className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-muted ${
          item.danger ? 'text-red-500' : ''
        } ${item.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        onClick={handleClick}
        disabled={item.disabled}
      >
        {item.icon && <span className="w-4 h-4 shrink-0">{item.icon}</span>}
        <span className="flex-1">{item.label}</span>
        {hasSubmenu && <ChevronRight className="w-3 h-3 ml-auto" />}
      </button>

      {isSubmenuOpen && item.submenu && (
        <div
          className="fixed z-[60] min-w-[160px] bg-background border rounded-md shadow-lg py-1"
          style={{ top: submenuPos.y, left: submenuPos.x }}
        >
          {item.submenu.map((subItem, subIndex) => (
            <button
              key={subIndex}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-muted ${
                subItem.danger ? 'text-red-500' : ''
              } ${subItem.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={() => {
                if (subItem.onClick && !subItem.disabled) {
                  subItem.onClick()
                  onClose()
                }
              }}
              disabled={subItem.disabled}
            >
              {subItem.icon && <span className="w-4 h-4 shrink-0">{subItem.icon}</span>}
              <span className="flex-1">{subItem.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
