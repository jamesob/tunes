package models

type Track struct {
	ID              int64   `json:"id"`
	FilePath        string  `json:"file_path"`
	FileName        string  `json:"file_name"`
	FileSize        int64   `json:"file_size,omitempty"`
	FileModified    int64   `json:"-"`
	Title           string  `json:"title"`
	Artist          string  `json:"artist"`
	Album           string  `json:"album"`
	AlbumArtist     string  `json:"album_artist,omitempty"`
	TrackNum        int     `json:"track_num,omitempty"`
	DiscNum         int     `json:"disc_num,omitempty"`
	Year            int     `json:"year,omitempty"`
	Genre           string  `json:"genre,omitempty"`
	DurationMs      int     `json:"duration_ms,omitempty"`
	ArtistID        *int64  `json:"artist_id,omitempty"`
	AlbumID         *int64  `json:"album_id,omitempty"`
	PlayCount       int     `json:"play_count"`
	LastPlayed      *int64  `json:"last_played,omitempty"`
	DateAdded       int64   `json:"date_added"`
	Format          string  `json:"format,omitempty"`
	Bitrate         int     `json:"bitrate,omitempty"`
	SampleRate      int     `json:"sample_rate,omitempty"`
	Waveform        string  `json:"waveform,omitempty"`
}

type Album struct {
	ID          int64   `json:"id"`
	Title       string  `json:"title"`
	ArtistID    *int64  `json:"artist_id,omitempty"`
	ArtistName  string  `json:"artist_name,omitempty"`
	Year        int     `json:"year,omitempty"`
	TrackCount  int     `json:"track_count,omitempty"`
	HasArt      bool    `json:"has_art"`
}

type Artist struct {
	ID         int64  `json:"id"`
	Name       string `json:"name"`
	AlbumCount int    `json:"album_count,omitempty"`
	TrackCount int    `json:"track_count,omitempty"`
}

type Playlist struct {
	ID        int64   `json:"id"`
	Name      string  `json:"name"`
	UserID    *int64  `json:"user_id,omitempty"`
	CreatedAt int64   `json:"created_at"`
	UpdatedAt *int64  `json:"updated_at,omitempty"`
	Tracks    []Track `json:"tracks,omitempty"`
}

type Genre struct {
	Name       string `json:"name"`
	TrackCount int    `json:"track_count"`
}

type BrowseItem struct {
	Name    string `json:"name"`
	Path    string `json:"path"`
	IsDir   bool   `json:"is_dir"`
	TrackID *int64 `json:"track_id,omitempty"`
}

type PaneLayout struct {
	ID        int64  `json:"id"`
	UserID    int64  `json:"user_id"`
	Layout    string `json:"layout"`
	UpdatedAt int64  `json:"updated_at"`
}
