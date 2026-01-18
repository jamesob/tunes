import { useEffect } from 'react'
import { usePlayerStore } from '../stores/player'
import { useQueueStore } from '../stores/queue'
import { usePanesStore } from '../stores/panes'

interface UseKeyboardOptions {
  onSearch?: () => void
}

export function useKeyboard({ onSearch }: UseKeyboardOptions = {}) {
  const { toggle, currentTrack } = usePlayerStore()
  const { playNext, playPrevious } = useQueueStore()
  const { focusedPaneId, closeFocusedPane, openNewPane } = usePanesStore()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return
      }

      // Ctrl/Cmd + K = Search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        onSearch?.()
        return
      }

      // Space = Play/Pause
      if (e.key === ' ' && currentTrack) {
        e.preventDefault()
        toggle()
        return
      }

      // Arrow keys for skip (when not in input)
      if (e.key === 'ArrowRight' && e.ctrlKey) {
        e.preventDefault()
        playNext()
        return
      }

      if (e.key === 'ArrowLeft' && e.ctrlKey) {
        e.preventDefault()
        playPrevious()
        return
      }

      // x = Close focused pane
      if (e.key === 'x' && focusedPaneId) {
        e.preventDefault()
        closeFocusedPane()
        return
      }

      // o = Open new pane
      if (e.key === 'o') {
        e.preventDefault()
        openNewPane()
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [toggle, currentTrack, playNext, playPrevious, onSearch, focusedPaneId, closeFocusedPane, openNewPane])
}
