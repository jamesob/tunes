import { useQuery } from '@tanstack/react-query'
import { api } from './client'

export function useTracks(limit = 100, offset = 0) {
  return useQuery({
    queryKey: ['tracks', limit, offset],
    queryFn: () => api.getTracks(limit, offset),
  })
}

export function useTrack(id: number) {
  return useQuery({
    queryKey: ['track', id],
    queryFn: () => api.getTrack(id),
    enabled: id > 0,
  })
}

export function useBrowse(path: string, collection?: string) {
  return useQuery({
    queryKey: ['browse', path, collection],
    queryFn: () => api.browse(path, collection),
  })
}

export function useCollections() {
  return useQuery({
    queryKey: ['collections'],
    queryFn: () => api.getCollections(),
  })
}

export function useSearch(query: string) {
  return useQuery({
    queryKey: ['search', query],
    queryFn: () => api.search(query),
    enabled: query.length > 0,
  })
}

export function useAlbums() {
  return useQuery({
    queryKey: ['albums'],
    queryFn: () => api.getAlbums(),
  })
}

export function useAlbumTracks(id: number) {
  return useQuery({
    queryKey: ['album', id],
    queryFn: () => api.getAlbumTracks(id),
    enabled: id > 0,
  })
}

export function useArtists() {
  return useQuery({
    queryKey: ['artists'],
    queryFn: () => api.getArtists(),
  })
}

export function useGenres() {
  return useQuery({
    queryKey: ['genres'],
    queryFn: () => api.getGenres(),
  })
}

export function useRecentTracks(limit = 50) {
  return useQuery({
    queryKey: ['recent', limit],
    queryFn: () => api.getRecentTracks(limit),
  })
}

export function useUnplayedTracks(limit = 50) {
  return useQuery({
    queryKey: ['unplayed', limit],
    queryFn: () => api.getUnplayedTracks(limit),
  })
}

export function useStatus() {
  return useQuery({
    queryKey: ['status'],
    queryFn: () => api.getStatus(),
    refetchInterval: 5000,
  })
}

export function usePlaylists() {
  return useQuery({
    queryKey: ['playlists'],
    queryFn: () => api.getPlaylists(),
  })
}

export function usePlaylist(id: number) {
  return useQuery({
    queryKey: ['playlist', id],
    queryFn: () => api.getPlaylist(id),
    enabled: id > 0,
  })
}
