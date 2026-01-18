import { useState } from 'react'
import { X, Sun, Moon, Monitor, Rows3, Rows2, Plus, Trash2, FolderOpen } from 'lucide-react'
import { useSettingsStore, ThemeMode, TrackViewMode } from '../../stores/settings'
import { useCollections } from '../../api/hooks'
import { api } from '../../api/client'
import { useQueryClient } from '@tanstack/react-query'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const { theme, trackViewMode, setTheme, setTrackViewMode } = useSettingsStore()
  const { data: collectionsData, isLoading: collectionsLoading } = useCollections()
  const queryClient = useQueryClient()
  const [newCollectionPath, setNewCollectionPath] = useState('')
  const [addingCollection, setAddingCollection] = useState(false)

  if (!open) return null

  const handleAddCollection = async () => {
    if (!newCollectionPath.trim()) return
    setAddingCollection(true)
    try {
      await api.addCollection(newCollectionPath.trim())
      queryClient.invalidateQueries({ queryKey: ['collections'] })
      setNewCollectionPath('')
    } catch (err) {
      console.error('Failed to add collection:', err)
    } finally {
      setAddingCollection(false)
    }
  }

  const handleRemoveCollection = async (path: string) => {
    try {
      await api.removeCollection(path)
      queryClient.invalidateQueries({ queryKey: ['collections'] })
    } catch (err) {
      console.error('Failed to remove collection:', err)
    }
  }

  const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ]

  const viewOptions: { value: TrackViewMode; label: string; icon: typeof Rows3 }[] = [
    { value: 'condensed', label: 'Condensed', icon: Rows3 },
    { value: 'full', label: 'Full', icon: Rows2 },
  ]

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => onOpenChange(false)}
      />

      {/* Dialog */}
      <div className="fixed top-[15%] left-1/2 -translate-x-1/2 w-full max-w-lg bg-background border rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-sm font-medium">Settings</h2>
          <button
            onClick={() => onOpenChange(false)}
            className="p-1 hover:bg-muted rounded"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-6 max-h-[60vh] overflow-auto">
          {/* Theme */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Theme
            </label>
            <div className="flex gap-2 mt-2">
              {themeOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setTheme(option.value)}
                  className={`flex items-center gap-2 px-3 py-2 rounded border text-sm ${
                    theme === option.value
                      ? 'border-foreground bg-muted'
                      : 'border-muted hover:border-muted-foreground/50'
                  }`}
                >
                  <option.icon className="w-4 h-4" />
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Track View */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Track Display
            </label>
            <div className="flex gap-2 mt-2">
              {viewOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setTrackViewMode(option.value)}
                  className={`flex items-center gap-2 px-3 py-2 rounded border text-sm ${
                    trackViewMode === option.value
                      ? 'border-foreground bg-muted'
                      : 'border-muted hover:border-muted-foreground/50'
                  }`}
                >
                  <option.icon className="w-4 h-4" />
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {trackViewMode === 'condensed'
                ? 'Shows title, artist, album, and duration on one line'
                : 'Shows title and artist on separate lines'}
            </p>
          </div>

          {/* Collections */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Music Collections
            </label>
            <p className="text-xs text-muted-foreground mt-1 mb-2">
              Directories that are scanned for music files
            </p>

            {collectionsLoading ? (
              <div className="text-sm text-muted-foreground">Loading...</div>
            ) : (
              <div className="space-y-2">
                {collectionsData?.collections?.map((collection) => (
                  <div
                    key={collection.path}
                    className="flex items-center gap-2 px-3 py-2 bg-muted rounded text-sm"
                  >
                    <FolderOpen className="w-4 h-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">{collection.name}</div>
                      <div className="truncate text-xs text-muted-foreground font-mono">
                        {collection.path}
                      </div>
                    </div>
                    {collection.primary && (
                      <span className="text-[10px] text-muted-foreground bg-background px-1.5 py-0.5 rounded">
                        Primary
                      </span>
                    )}
                    {!collection.primary && (
                      <button
                        onClick={() => handleRemoveCollection(collection.path)}
                        className="p-1 hover:bg-background rounded text-muted-foreground hover:text-destructive"
                        title="Remove collection"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                {/* Add collection */}
                <div className="flex gap-2 mt-3">
                  <input
                    type="text"
                    value={newCollectionPath}
                    onChange={(e) => setNewCollectionPath(e.target.value)}
                    placeholder="/path/to/music"
                    className="flex-1 px-3 py-2 text-sm bg-muted rounded border-0 focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCollection()}
                  />
                  <button
                    onClick={handleAddCollection}
                    disabled={!newCollectionPath.trim() || addingCollection}
                    className="px-3 py-2 bg-foreground text-background rounded text-sm hover:opacity-90 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t flex justify-end">
          <button
            onClick={() => onOpenChange(false)}
            className="px-4 py-2 text-sm hover:bg-muted rounded"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
