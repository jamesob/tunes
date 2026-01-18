import { create } from 'zustand'
import type { Track } from '../types/api'
import { usePlayerStore } from './player'

interface QueueState {
  items: Track[]
  currentIndex: number
  history: Track[]
  sourcePaneId: string | null // The playlist pane that is the source of current queue

  setQueue: (tracks: Track[], startIndex?: number, sourcePaneId?: string) => void
  queueNext: (track: Track) => void
  queueAppend: (track: Track) => void
  playNext: () => void
  playPrevious: () => void
  skipTo: (index: number) => void
  reorder: (fromIndex: number, toIndex: number) => void
  clear: () => void
  updateSourceTracks: (paneId: string, tracks: Track[]) => void
  getSourcePaneId: () => string | null
}

export const useQueueStore = create<QueueState>((set, get) => ({
  items: [],
  currentIndex: -1,
  history: [],
  sourcePaneId: null,

  setQueue: (tracks, startIndex = 0, sourcePaneId) => {
    set({ items: tracks, currentIndex: startIndex, sourcePaneId: sourcePaneId || null })
    if (tracks[startIndex]) {
      usePlayerStore.getState().play(tracks[startIndex])
    }
  },

  queueNext: (track) => {
    const { items, currentIndex } = get()
    const newItems = [...items]
    newItems.splice(currentIndex + 1, 0, track)
    set({ items: newItems })
  },

  queueAppend: (track) => {
    set((state) => ({ items: [...state.items, track] }))
  },

  playNext: () => {
    const { items, currentIndex, history } = get()
    const current = items[currentIndex]

    if (currentIndex < items.length - 1) {
      const nextIndex = currentIndex + 1
      set({
        currentIndex: nextIndex,
        history: current ? [...history.slice(-49), current] : history,
      })
      usePlayerStore.getState().play(items[nextIndex])
    } else {
      // End of queue
      usePlayerStore.setState({ isPlaying: false, progress: 0 })
    }
  },

  playPrevious: () => {
    const { items, currentIndex } = get()
    if (currentIndex > 0) {
      const prevIndex = currentIndex - 1
      set({ currentIndex: prevIndex })
      usePlayerStore.getState().play(items[prevIndex])
    }
  },

  skipTo: (index) => {
    const { items } = get()
    if (items[index]) {
      set({ currentIndex: index })
      usePlayerStore.getState().play(items[index])
    }
  },

  reorder: (fromIndex, toIndex) => {
    set((state) => {
      const newItems = [...state.items]
      const [moved] = newItems.splice(fromIndex, 1)
      newItems.splice(toIndex, 0, moved)

      // Adjust currentIndex if needed
      let newCurrentIndex = state.currentIndex
      if (state.currentIndex === fromIndex) {
        newCurrentIndex = toIndex
      } else if (fromIndex < state.currentIndex && toIndex >= state.currentIndex) {
        newCurrentIndex--
      } else if (fromIndex > state.currentIndex && toIndex <= state.currentIndex) {
        newCurrentIndex++
      }

      return { items: newItems, currentIndex: newCurrentIndex }
    })
  },

  clear: () => {
    set({ items: [], currentIndex: -1, sourcePaneId: null })
  },

  updateSourceTracks: (paneId, tracks) => {
    const { sourcePaneId, items, currentIndex } = get()

    // Only update if this pane is the current source
    if (sourcePaneId !== paneId) return

    // Try to find the currently playing track in the new tracks list
    const currentTrack = items[currentIndex]
    let newCurrentIndex = 0

    if (currentTrack) {
      const foundIndex = tracks.findIndex(t => t.id === currentTrack.id)
      if (foundIndex !== -1) {
        newCurrentIndex = foundIndex
      }
    }

    set({ items: tracks, currentIndex: newCurrentIndex })
  },

  getSourcePaneId: () => get().sourcePaneId,
}))

// Register the onEnded callback
usePlayerStore.getState().setOnEnded(() => {
  useQueueStore.getState().playNext()
})
