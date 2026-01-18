package db

import (
	"database/sql"

	"tunes/internal/models"
)

func GetTracks(db *sql.DB, limit, offset int) ([]models.Track, int, error) {
	var total int
	db.QueryRow("SELECT COUNT(*) FROM tracks").Scan(&total)

	rows, err := db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks
		ORDER BY artist, album, disc_num, track_num
		LIMIT ? OFFSET ?`,
		limit, offset,
	)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	return scanTracks(rows), total, nil
}

func GetTrackByID(db *sql.DB, id int64) (*models.Track, error) {
	row := db.QueryRow(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks WHERE id = ?`, id)

	return scanTrack(row)
}

func SearchTracks(db *sql.DB, query string, limit int) ([]models.Track, error) {
	rows, err := db.Query(`
		SELECT t.id, t.file_path, t.file_name, t.file_size,
			t.title, t.artist, t.album, t.album_artist,
			t.track_num, t.disc_num, t.year, t.genre,
			t.duration_ms, t.play_count, t.last_played, t.date_added, t.format, t.album_id
		FROM tracks t
		JOIN tracks_fts fts ON t.id = fts.rowid
		WHERE tracks_fts MATCH ?
		ORDER BY rank
		LIMIT ?`,
		query+"*", limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTracks(rows), nil
}

func GetRecentTracks(db *sql.DB, limit int) ([]models.Track, error) {
	rows, err := db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks
		ORDER BY date_added DESC
		LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTracks(rows), nil
}

func GetUnplayedTracks(db *sql.DB, limit int) ([]models.Track, error) {
	rows, err := db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks
		WHERE last_played IS NULL OR last_played < unixepoch() - 86400 * 30
		ORDER BY COALESCE(last_played, 0) ASC
		LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTracks(rows), nil
}

func GetAlbums(db *sql.DB) ([]models.Album, error) {
	rows, err := db.Query(`
		SELECT a.id, a.title, a.artist_id, ar.name, a.year,
			COUNT(t.id) as track_count,
			CASE WHEN a.art IS NOT NULL THEN 1 ELSE 0 END as has_art
		FROM albums a
		LEFT JOIN artists ar ON a.artist_id = ar.id
		LEFT JOIN tracks t ON t.album_id = a.id
		GROUP BY a.id
		ORDER BY ar.name, a.year, a.title`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var albums []models.Album
	for rows.Next() {
		var a models.Album
		var artistName sql.NullString
		rows.Scan(&a.ID, &a.Title, &a.ArtistID, &artistName, &a.Year, &a.TrackCount, &a.HasArt)
		a.ArtistName = artistName.String
		albums = append(albums, a)
	}
	return albums, nil
}

func GetAlbumTracks(db *sql.DB, albumID int64) ([]models.Track, error) {
	rows, err := db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks
		WHERE album_id = ?
		ORDER BY disc_num, track_num`, albumID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTracks(rows), nil
}

func GetArtists(db *sql.DB) ([]models.Artist, error) {
	rows, err := db.Query(`
		SELECT a.id, a.name,
			COUNT(DISTINCT al.id) as album_count,
			COUNT(DISTINCT t.id) as track_count
		FROM artists a
		LEFT JOIN albums al ON al.artist_id = a.id
		LEFT JOIN tracks t ON t.artist_id = a.id
		GROUP BY a.id
		ORDER BY a.name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var artists []models.Artist
	for rows.Next() {
		var a models.Artist
		rows.Scan(&a.ID, &a.Name, &a.AlbumCount, &a.TrackCount)
		artists = append(artists, a)
	}
	return artists, nil
}

func GetGenres(db *sql.DB) ([]models.Genre, error) {
	rows, err := db.Query(`
		SELECT genre, COUNT(*) as track_count
		FROM tracks
		WHERE genre IS NOT NULL AND genre != ''
		GROUP BY genre
		ORDER BY genre`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var genres []models.Genre
	for rows.Next() {
		var g models.Genre
		rows.Scan(&g.Name, &g.TrackCount)
		genres = append(genres, g)
	}
	return genres, nil
}

func GetGenreTracks(db *sql.DB, genre string) ([]models.Track, error) {
	rows, err := db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks
		WHERE genre = ?
		ORDER BY artist, album, track_num`, genre)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanTracks(rows), nil
}

func GetLibraryStats(db *sql.DB) (tracks, albums, artists int) {
	db.QueryRow("SELECT COUNT(*) FROM tracks").Scan(&tracks)
	db.QueryRow("SELECT COUNT(*) FROM albums").Scan(&albums)
	db.QueryRow("SELECT COUNT(*) FROM artists").Scan(&artists)
	return
}

func scanTracks(rows *sql.Rows) []models.Track {
	var tracks []models.Track
	for rows.Next() {
		t, _ := scanTrackRow(rows)
		tracks = append(tracks, *t)
	}
	return tracks
}

type scannable interface {
	Scan(dest ...any) error
}

func scanTrack(row *sql.Row) (*models.Track, error) {
	return scanTrackRow(row)
}

func scanTrackRow(s scannable) (*models.Track, error) {
	var t models.Track
	var title, artist, album, albumArtist, genre, format sql.NullString
	var durationMs, lastPlayed, albumID sql.NullInt64

	err := s.Scan(
		&t.ID, &t.FilePath, &t.FileName, &t.FileSize,
		&title, &artist, &album, &albumArtist,
		&t.TrackNum, &t.DiscNum, &t.Year, &genre,
		&durationMs, &t.PlayCount, &lastPlayed, &t.DateAdded, &format, &albumID,
	)
	if err != nil {
		return nil, err
	}

	t.Title = title.String
	t.Artist = artist.String
	t.Album = album.String
	t.AlbumArtist = albumArtist.String
	t.Genre = genre.String
	t.Format = format.String
	if durationMs.Valid {
		t.DurationMs = int(durationMs.Int64)
	}
	if lastPlayed.Valid {
		t.LastPlayed = &lastPlayed.Int64
	}
	if albumID.Valid {
		t.AlbumID = &albumID.Int64
	}

	return &t, nil
}
