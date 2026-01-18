import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type TrackViewMode = 'condensed' | 'full'
export type ThemeMode = 'light' | 'dark' | 'system'

interface SettingsState {
  theme: ThemeMode
  trackViewMode: TrackViewMode

  setTheme: (theme: ThemeMode) => void
  setTrackViewMode: (mode: TrackViewMode) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      trackViewMode: 'condensed',

      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },

      setTrackViewMode: (trackViewMode) => set({ trackViewMode }),
    }),
    {
      name: 'tunes-settings',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyTheme(state.theme)
        }
      },
    }
  )
)

function applyTheme(theme: ThemeMode) {
  const root = document.documentElement

  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', prefersDark)
  } else {
    root.classList.toggle('dark', theme === 'dark')
  }
}

// Listen for system theme changes
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const { theme } = useSettingsStore.getState()
    if (theme === 'system') {
      applyTheme('system')
    }
  })
}
