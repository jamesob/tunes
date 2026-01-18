export interface Track {
  id: number
  file_path: string
  file_name: string
  file_size?: number
  title: string
  artist: string
  album: string
  album_artist?: string
  track_num?: number
  disc_num?: number
  year?: number
  genre?: string
  duration_ms?: number
  artist_id?: number
  album_id?: number
  play_count: number
  last_played?: number
  date_added: number
  format?: string
}

export interface Album {
  id: number
  title: string
  artist_id?: number
  artist_name?: string
  year?: number
  track_count?: number
  has_art: boolean
}

export interface Artist {
  id: number
  name: string
  album_count?: number
  track_count?: number
}

export interface Genre {
  name: string
  track_count: number
}

export interface BrowseItem {
  name: string
  path: string
  is_dir: boolean
  track_id?: number
}

export interface Playlist {
  id: number
  name: string
  created_at: number
  updated_at?: number
  track_count?: number
  tracks?: Track[]
}

export interface LibraryStatus {
  tracks: number
  albums: number
  artists: number
  scanning: boolean
  ffmpeg_available?: boolean
  missing_waveforms?: number
  missing_fingerprints?: number
  duplicates?: number
}

export interface DuplicatePair {
  duplicate: {
    id: number
    file_path: string
    title: string
    artist: string
    album: string
    file_size: number
  }
  original: {
    id: number
    file_path: string
    title: string
    artist: string
    album: string
    file_size: number
  }
}

export interface Collection {
  path: string
  name: string
  primary: boolean
}
