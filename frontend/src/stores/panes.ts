import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types/api'

export type PaneType = 'file-browser' | 'track-list' | 'genres' | 'playlist' | 'search-results' | 'dev-log' | 'queue' | 'now-playing' | 'empty'

export interface PaneConfig {
  id: string
  type: PaneType
  title: string
  // Type-specific config
  path?: string // for file-browser
  trackSource?: 'recent' | 'unplayed' | 'all' // for track-list
  playlistId?: number // for playlist
  searchQuery?: string // for search-results
  tracks?: Track[] // for playlist - stored tracks
}

interface PanesState {
  panes: PaneConfig[]
  layout: 'grid-2x2' | 'grid-1x2' | 'grid-2x1' | 'single'
  focusedPaneId: string | null

  addPane: (pane: Omit<PaneConfig, 'id'>) => void
  removePane: (id: string) => void
  updatePane: (id: string, updates: Partial<PaneConfig>) => void
  setLayout: (layout: PanesState['layout']) => void
  reorderPanes: (activeId: string, overId: string) => void
  resetToDefault: () => void
  addTrackToPlaylist: (paneId: string, track: Track, index: number) => void
  removeTrackFromPlaylist: (paneId: string, trackIndex: number) => void
  reorderPlaylistTrack: (paneId: string, fromIndex: number, toIndex: number) => void
  setPlaylistTracks: (paneId: string, tracks: Track[]) => void
  setFocusedPane: (id: string | null) => void
  closeFocusedPane: () => void
  openNewPane: () => void
  findDuplicatePane: (pane: Omit<PaneConfig, 'id'>) => PaneConfig | undefined
  addPaneOrFocus: (pane: Omit<PaneConfig, 'id'>) => void
}

const defaultPanes: PaneConfig[] = [
  { id: 'files', type: 'file-browser', title: 'Files' },
  { id: 'recent', type: 'track-list', title: 'Recently Added', trackSource: 'recent' },
  { id: 'unplayed', type: 'track-list', title: 'Not Played Recently', trackSource: 'unplayed' },
  { id: 'genres', type: 'genres', title: 'Genres' },
]

let paneCounter = 0

export const usePanesStore = create<PanesState>()(
  persist(
    (set, get) => ({
      panes: defaultPanes,
      layout: 'grid-2x2',
      focusedPaneId: null,

      addPane: (pane) => {
        const id = `pane-${Date.now()}-${++paneCounter}`
        set((state) => ({
          panes: [...state.panes, { ...pane, id }],
        }))
      },

      removePane: (id) => {
        set((state) => ({
          panes: state.panes.filter((p) => p.id !== id),
        }))
      },

      updatePane: (id, updates) => {
        set((state) => ({
          panes: state.panes.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        }))
      },

      setLayout: (layout) => set({ layout }),

      reorderPanes: (activeId, overId) => {
        set((state) => {
          const oldIndex = state.panes.findIndex((p) => p.id === activeId)
          const newIndex = state.panes.findIndex((p) => p.id === overId)
          if (oldIndex === -1 || newIndex === -1) return state
          const newPanes = [...state.panes]
          const [removed] = newPanes.splice(oldIndex, 1)
          newPanes.splice(newIndex, 0, removed)
          return { panes: newPanes }
        })
      },

      resetToDefault: () =>
        set({
          panes: defaultPanes,
          layout: 'grid-2x2',
        }),

      addTrackToPlaylist: (paneId, track, index) => {
        set((state) => ({
          panes: state.panes.map((p) => {
            if (p.id !== paneId || p.type !== 'playlist') return p
            const tracks = p.tracks || []
            // Prevent duplicates
            if (tracks.some((t) => t.id === track.id)) return p
            const newTracks = [...tracks]
            const insertAt = index < 0 ? tracks.length : Math.min(index, tracks.length)
            newTracks.splice(insertAt, 0, track)
            return { ...p, tracks: newTracks }
          }),
        }))
      },

      removeTrackFromPlaylist: (paneId, trackIndex) => {
        set((state) => ({
          panes: state.panes.map((p) => {
            if (p.id !== paneId || p.type !== 'playlist') return p
            const tracks = p.tracks || []
            return { ...p, tracks: tracks.filter((_, i) => i !== trackIndex) }
          }),
        }))
      },

      reorderPlaylistTrack: (paneId, fromIndex, toIndex) => {
        set((state) => ({
          panes: state.panes.map((p) => {
            if (p.id !== paneId || p.type !== 'playlist') return p
            const tracks = [...(p.tracks || [])]
            const [removed] = tracks.splice(fromIndex, 1)
            // Adjust target index when moving forward (indices shift after removal)
            const adjustedIndex = fromIndex < toIndex ? toIndex - 1 : toIndex
            tracks.splice(adjustedIndex, 0, removed)
            return { ...p, tracks }
          }),
        }))
      },

      setPlaylistTracks: (paneId, tracks) => {
        set((state) => ({
          panes: state.panes.map((p) => {
            if (p.id !== paneId || p.type !== 'playlist') return p
            return { ...p, tracks }
          }),
        }))
      },

      setFocusedPane: (id) => set({ focusedPaneId: id }),

      closeFocusedPane: () => {
        const { focusedPaneId, panes } = get()
        if (!focusedPaneId || panes.length <= 1) return

        const removedIndex = panes.findIndex((p) => p.id === focusedPaneId)
        const newPanes = panes.filter((p) => p.id !== focusedPaneId)

        // Focus the next pane or the previous one if we removed the last
        const newFocusIndex = Math.min(removedIndex, newPanes.length - 1)
        const newFocusId = newPanes[newFocusIndex]?.id || null

        set({ panes: newPanes, focusedPaneId: newFocusId })
      },

      openNewPane: () => {
        const id = `pane-${Date.now()}-${++paneCounter}`
        set((state) => ({
          panes: [...state.panes, { id, type: 'empty', title: 'New Pane' }],
          focusedPaneId: id,
        }))
      },

      findDuplicatePane: (pane) => {
        const { panes } = get()
        return panes.find((p) => {
          // Same type is required
          if (p.type !== pane.type) return false

          // For special singleton types (dev-log, queue, now-playing), any match is a duplicate
          if (pane.type === 'dev-log' || pane.type === 'queue' || pane.type === 'now-playing') return true

          // For playlist, check if same playlistId (if specified)
          if (pane.type === 'playlist' && pane.playlistId !== undefined) {
            return p.playlistId === pane.playlistId
          }

          // For track-list, check if same trackSource
          if (pane.type === 'track-list' && pane.trackSource) {
            return p.trackSource === pane.trackSource
          }

          // For file-browser with specific path, check path
          if (pane.type === 'file-browser' && pane.path) {
            return p.path === pane.path
          }

          // For genres, any match is duplicate (only one genres pane needed)
          if (pane.type === 'genres') return true

          return false
        })
      },

      addPaneOrFocus: (pane) => {
        const duplicate = get().findDuplicatePane(pane)
        if (duplicate) {
          set({ focusedPaneId: duplicate.id })
        } else {
          const id = `pane-${Date.now()}-${++paneCounter}`
          set((state) => ({
            panes: [...state.panes, { ...pane, id }],
            focusedPaneId: id,
          }))
        }
      },
    }),
    {
      name: 'tunes-panes',
    }
  )
)
