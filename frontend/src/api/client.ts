const BASE_URL = '/api'

async function fetchJSON<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })
  if (!res.ok) {
    throw new Error(`API error: ${res.status}`)
  }
  return res.json()
}

export const api = {
  getTracks: (limit = 100, offset = 0) =>
    fetchJSON<{ tracks: Track[]; total: number }>(`/tracks?limit=${limit}&offset=${offset}`),

  getTrack: (id: number) =>
    fetchJSON<Track>(`/tracks/${id}`),

  getWaveform: (id: number) =>
    fetchJSON<{ waveform: number[] | null }>(`/tracks/${id}/waveform`),

  getStreamUrl: (id: number) =>
    `${BASE_URL}/tracks/${id}/stream`,

  getAlbumArtUrl: (albumId: number) =>
    `${BASE_URL}/albums/${albumId}/art`,

  browse: (path = '/', collection?: string) =>
    fetchJSON<{ items: BrowseItem[]; path: string }>(`/browse?path=${encodeURIComponent(path)}${collection ? `&collection=${encodeURIComponent(collection)}` : ''}`),

  getCollections: () =>
    fetchJSON<{ collections: Collection[] }>('/collections'),

  search: (query: string, limit = 50) =>
    fetchJSON<{ results: Track[] }>(`/search?q=${encodeURIComponent(query)}&limit=${limit}`),

  getAlbums: () =>
    fetchJSON<{ albums: Album[]; total: number }>('/albums'),

  getAlbumTracks: (id: number) =>
    fetchJSON<{ tracks: Track[] }>(`/albums/${id}`),

  getArtists: () =>
    fetchJSON<{ artists: Artist[]; total: number }>('/artists'),

  getArtistTracks: (id: number) =>
    fetchJSON<{ tracks: Track[] }>(`/artists/${id}`),

  getGenres: () =>
    fetchJSON<{ genres: Genre[] }>('/genres'),

  getGenreTracks: (name: string) =>
    fetchJSON<{ tracks: Track[] }>(`/genres/${encodeURIComponent(name)}/tracks`),

  getRecentTracks: (limit = 50) =>
    fetchJSON<{ tracks: Track[] }>(`/views/recent?limit=${limit}`),

  getUnplayedTracks: (limit = 50) =>
    fetchJSON<{ tracks: Track[] }>(`/views/unplayed?limit=${limit}`),

  getStatus: () =>
    fetchJSON<LibraryStatus>('/system/status'),

  triggerScan: () =>
    fetchJSON<{ status: string }>('/system/scan', { method: 'POST' }),

  backfillWaveforms: () =>
    fetchJSON<{ status: string }>('/system/backfill-waveforms', { method: 'POST' }),

  backfillFingerprints: () =>
    fetchJSON<{ status: string }>('/system/backfill-fingerprints', { method: 'POST' }),

  getDuplicates: () =>
    fetchJSON<{ duplicates: DuplicatePair[]; count: number }>('/duplicates'),

  getLayout: () =>
    fetchJSON<{ layout: unknown }>('/layout'),

  saveLayout: (layout: unknown) =>
    fetchJSON<{ status: string }>('/layout', {
      method: 'PUT',
      body: JSON.stringify(layout),
    }),

  moveFile: (trackId: number, newPath: string) =>
    fetchJSON<{ status: string; new_path: string }>('/tracks/move', {
      method: 'POST',
      body: JSON.stringify({ track_id: trackId, new_path: newPath }),
    }),

  // Playlist methods
  getPlaylists: () =>
    fetchJSON<{ playlists: Playlist[] }>('/playlists'),

  createPlaylist: (name: string) =>
    fetchJSON<{ id: number; name: string }>('/playlists', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  getPlaylist: (id: number) =>
    fetchJSON<Playlist>(`/playlists/${id}`),

  updatePlaylist: (id: number, name: string) =>
    fetchJSON<{ status: string }>(`/playlists/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name }),
    }),

  deletePlaylist: (id: number) =>
    fetchJSON<{ status: string }>(`/playlists/${id}`, {
      method: 'DELETE',
    }),

  setPlaylistTracks: (id: number, trackIds: number[]) =>
    fetchJSON<{ status: string; track_count: number }>(`/playlists/${id}/tracks`, {
      method: 'PUT',
      body: JSON.stringify({ track_ids: trackIds }),
    }),

  addPlaylistTrack: (playlistId: number, trackId: number) =>
    fetchJSON<{ status: string }>(`/playlists/${playlistId}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ track_id: trackId }),
    }),

  rescanTrack: (id: number) =>
    fetchJSON<{ status: string }>(`/tracks/${id}/rescan`, { method: 'POST' }),

  rescanPath: (path: string) =>
    fetchJSON<{ status: string }>(`/browse/rescan`, {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),

  addCollection: (path: string, name?: string) =>
    fetchJSON<{ status: string }>('/collections', {
      method: 'POST',
      body: JSON.stringify({ path, name }),
    }),

  removeCollection: (path: string) =>
    fetchJSON<{ status: string }>(`/collections?path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
    }),
}

import type { Track, Album, Artist, Genre, BrowseItem, LibraryStatus, Playlist, DuplicatePair, Collection } from '../types/api'
