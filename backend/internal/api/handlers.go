package api

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"tunes/internal/db"
	"tunes/internal/events"
	"tunes/internal/fingerprint"
	"tunes/internal/indexer"
	"tunes/internal/models"
	"tunes/internal/waveform"
)

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleListTracks(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	if limit <= 0 {
		limit = 100
	}

	tracks, total, err := db.GetTracks(s.db, limit, offset)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks, "total": total})
}

func (s *Server) handleGetTrack(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	track, err := db.GetTrackByID(s.db, id)
	if err != nil {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	writeJSON(w, http.StatusOK, track)
}

func (s *Server) handleStreamTrack(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	track, err := db.GetTrackByID(s.db, id)
	if err != nil {
		writeError(w, http.StatusNotFound, "not found")
		return
	}

	f, err := os.Open(track.FilePath)
	if err != nil {
		writeError(w, http.StatusNotFound, "file not found")
		return
	}
	defer f.Close()

	stat, _ := f.Stat()

	contentType := "application/octet-stream"
	switch strings.ToLower(filepath.Ext(track.FilePath)) {
	case ".mp3":
		contentType = "audio/mpeg"
	case ".flac":
		contentType = "audio/flac"
	case ".m4a":
		contentType = "audio/mp4"
	case ".ogg", ".opus":
		contentType = "audio/ogg"
	case ".wav":
		contentType = "audio/wav"
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Length", strconv.FormatInt(stat.Size(), 10))
	w.Header().Set("Accept-Ranges", "bytes")

	http.ServeContent(w, r, track.FileName, stat.ModTime(), f)
}

func (s *Server) handleBrowse(w http.ResponseWriter, r *http.Request) {
	reqPath := r.URL.Query().Get("path")
	if reqPath == "" {
		reqPath = "/"
	}

	// Allow specifying a collection root
	collectionRoot := r.URL.Query().Get("collection")
	root := ""

	if collectionRoot != "" {
		// Validate that the collection exists
		for _, dir := range s.cfg.Music.Directories {
			if dir.Path == collectionRoot {
				root = dir.Path
				break
			}
		}
		if root == "" {
			writeError(w, http.StatusBadRequest, "invalid collection")
			return
		}
	} else {
		root = s.cfg.PrimaryMusicDir()
	}

	if root == "" {
		writeError(w, http.StatusBadRequest, "no music directory configured")
		return
	}

	fullPath := filepath.Join(root, reqPath)
	fullPath = filepath.Clean(fullPath)

	if !strings.HasPrefix(fullPath, root) {
		writeError(w, http.StatusForbidden, "access denied")
		return
	}

	entries, err := os.ReadDir(fullPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "directory not found")
		return
	}

	var items []models.BrowseItem
	for _, e := range entries {
		name := e.Name()
		if strings.HasPrefix(name, ".") {
			continue
		}

		itemPath := filepath.Join(reqPath, name)
		isDir := e.IsDir()

		var trackID *int64
		if !isDir {
			ext := strings.ToLower(filepath.Ext(name))
			isAudio := false
			for _, f := range s.cfg.Music.Formats {
				if ext == f {
					isAudio = true
					break
				}
			}
			if !isAudio {
				continue
			}

			absPath := filepath.Join(root, itemPath)
			var id int64
			if err := s.db.QueryRow("SELECT id FROM tracks WHERE file_path = ?", absPath).Scan(&id); err == nil {
				trackID = &id
			}
		}

		items = append(items, models.BrowseItem{
			Name:    name,
			Path:    itemPath,
			IsDir:   isDir,
			TrackID: trackID,
		})
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].IsDir != items[j].IsDir {
			return items[i].IsDir
		}
		return items[i].Name < items[j].Name
	})

	writeJSON(w, http.StatusOK, map[string]any{
		"items": items,
		"path":  reqPath,
	})
}

func (s *Server) handleSearch(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query().Get("q")
	if query == "" {
		writeJSON(w, http.StatusOK, map[string]any{"results": []any{}})
		return
	}

	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 {
		limit = 50
	}

	tracks, err := db.SearchTracks(s.db, query, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"results": tracks})
}

func (s *Server) handleListAlbums(w http.ResponseWriter, r *http.Request) {
	albums, err := db.GetAlbums(s.db)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"albums": albums, "total": len(albums)})
}

func (s *Server) handleGetAlbum(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	tracks, err := db.GetAlbumTracks(s.db, id)
	if err != nil {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (s *Server) handleAlbumArt(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var art []byte
	var mime string
	err := s.db.QueryRow("SELECT art, art_mime FROM albums WHERE id = ?", id).Scan(&art, &mime)
	if err != nil || art == nil {
		writeError(w, http.StatusNotFound, "no artwork")
		return
	}

	w.Header().Set("Content-Type", mime)
	w.Header().Set("Cache-Control", "max-age=86400")
	w.Write(art)
}

func (s *Server) handleListArtists(w http.ResponseWriter, r *http.Request) {
	artists, err := db.GetArtists(s.db)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"artists": artists, "total": len(artists)})
}

func (s *Server) handleGetArtist(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	rows, err := s.db.Query(`
		SELECT id, file_path, file_name, file_size,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			duration_ms, play_count, last_played, date_added, format, album_id
		FROM tracks WHERE artist_id = ?
		ORDER BY album, disc_num, track_num`, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	var tracks []models.Track
	for rows.Next() {
		var t models.Track
		rows.Scan(
			&t.ID, &t.FilePath, &t.FileName, &t.FileSize,
			&t.Title, &t.Artist, &t.Album, &t.AlbumArtist,
			&t.TrackNum, &t.DiscNum, &t.Year, &t.Genre,
			&t.DurationMs, &t.PlayCount, &t.LastPlayed, &t.DateAdded, &t.Format, &t.AlbumID,
		)
		tracks = append(tracks, t)
	}

	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (s *Server) handleListGenres(w http.ResponseWriter, r *http.Request) {
	genres, err := db.GetGenres(s.db)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"genres": genres})
}

func (s *Server) handleGenreTracks(w http.ResponseWriter, r *http.Request) {
	name := chi.URLParam(r, "name")
	tracks, err := db.GetGenreTracks(s.db, name)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (s *Server) handleListPlaylists(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`
		SELECT p.id, p.name, p.created_at, p.updated_at, COUNT(pt.track_id) as track_count
		FROM playlists p
		LEFT JOIN playlist_tracks pt ON p.id = pt.playlist_id
		WHERE p.user_id = 1
		GROUP BY p.id
		ORDER BY p.updated_at DESC, p.created_at DESC`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	var playlists []map[string]any
	for rows.Next() {
		var id int64
		var name string
		var createdAt int64
		var updatedAt *int64
		var trackCount int
		rows.Scan(&id, &name, &createdAt, &updatedAt, &trackCount)
		playlists = append(playlists, map[string]any{
			"id":          id,
			"name":        name,
			"created_at":  createdAt,
			"updated_at":  updatedAt,
			"track_count": trackCount,
		})
	}

	if playlists == nil {
		playlists = []map[string]any{}
	}

	writeJSON(w, http.StatusOK, map[string]any{"playlists": playlists})
}

func (s *Server) handleCreatePlaylist(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	res, err := s.db.Exec("INSERT INTO playlists (name, user_id) VALUES (?, 1)", req.Name)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	id, _ := res.LastInsertId()
	writeJSON(w, http.StatusCreated, map[string]any{"id": id, "name": req.Name})
}

func (s *Server) handleGetPlaylist(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var p models.Playlist
	err := s.db.QueryRow("SELECT id, name, created_at FROM playlists WHERE id = ?", id).
		Scan(&p.ID, &p.Name, &p.CreatedAt)
	if err != nil {
		writeError(w, http.StatusNotFound, "not found")
		return
	}

	rows, _ := s.db.Query(`
		SELECT t.id, t.file_path, t.file_name, t.file_size,
			t.title, t.artist, t.album, t.album_artist,
			t.track_num, t.disc_num, t.year, t.genre,
			t.duration_ms, t.play_count, t.last_played, t.date_added, t.format, t.album_id
		FROM tracks t
		JOIN playlist_tracks pt ON t.id = pt.track_id
		WHERE pt.playlist_id = ?
		ORDER BY pt.position`, id)
	defer rows.Close()

	for rows.Next() {
		var t models.Track
		rows.Scan(
			&t.ID, &t.FilePath, &t.FileName, &t.FileSize,
			&t.Title, &t.Artist, &t.Album, &t.AlbumArtist,
			&t.TrackNum, &t.DiscNum, &t.Year, &t.Genre,
			&t.DurationMs, &t.PlayCount, &t.LastPlayed, &t.DateAdded, &t.Format, &t.AlbumID,
		)
		p.Tracks = append(p.Tracks, t)
	}

	writeJSON(w, http.StatusOK, p)
}

func (s *Server) handleUpdatePlaylist(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	_, err := s.db.Exec("UPDATE playlists SET name = ?, updated_at = unixepoch() WHERE id = ?", req.Name, id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

func (s *Server) handleDeletePlaylist(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	_, err := s.db.Exec("DELETE FROM playlists WHERE id = ?", id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) handleAddPlaylistTrack(w http.ResponseWriter, r *http.Request) {
	playlistID, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var req struct {
		TrackID int64 `json:"track_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	var maxPos int
	s.db.QueryRow("SELECT COALESCE(MAX(position), 0) FROM playlist_tracks WHERE playlist_id = ?", playlistID).Scan(&maxPos)

	_, err := s.db.Exec(
		"INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)",
		playlistID, req.TrackID, maxPos+1,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{"status": "added"})
}

func (s *Server) handleRemovePlaylistTrack(w http.ResponseWriter, r *http.Request) {
	playlistID, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	trackID, _ := strconv.ParseInt(chi.URLParam(r, "trackId"), 10, 64)

	_, err := s.db.Exec(
		"DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?",
		playlistID, trackID,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "removed"})
}

func (s *Server) handleSetPlaylistTracks(w http.ResponseWriter, r *http.Request) {
	playlistID, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var req struct {
		TrackIDs []int64 `json:"track_ids"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	// Start transaction
	tx, err := s.db.Begin()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback()

	// Delete all existing tracks
	_, err = tx.Exec("DELETE FROM playlist_tracks WHERE playlist_id = ?", playlistID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	// Insert new tracks in order
	for i, trackID := range req.TrackIDs {
		_, err = tx.Exec(
			"INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)",
			playlistID, trackID, i+1,
		)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
	}

	// Update playlist timestamp
	tx.Exec("UPDATE playlists SET updated_at = unixepoch() WHERE id = ?", playlistID)

	if err := tx.Commit(); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	// Get playlist name for event
	var playlistName string
	s.db.QueryRow("SELECT name FROM playlists WHERE id = ?", playlistID).Scan(&playlistName)
	s.events.Emit(events.EventPlaylistSaved, "Saved: "+playlistName, map[string]any{
		"playlist_id": playlistID,
		"track_count": len(req.TrackIDs),
	})

	writeJSON(w, http.StatusOK, map[string]any{"status": "updated", "track_count": len(req.TrackIDs)})
}

func (s *Server) handleRecentTracks(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 {
		limit = 50
	}

	tracks, err := db.GetRecentTracks(s.db, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (s *Server) handleUnplayedTracks(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 {
		limit = 50
	}

	tracks, err := db.GetUnplayedTracks(s.db, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (s *Server) handleGetLayout(w http.ResponseWriter, r *http.Request) {
	var layout string
	err := s.db.QueryRow("SELECT layout_json FROM pane_layouts WHERE user_id = 1").Scan(&layout)
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"layout": nil})
		return
	}

	var parsed any
	json.Unmarshal([]byte(layout), &parsed)
	writeJSON(w, http.StatusOK, map[string]any{"layout": parsed})
}

func (s *Server) handleSaveLayout(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(r.Body)

	_, err := s.db.Exec(`
		INSERT INTO pane_layouts (user_id, layout_json) VALUES (1, ?)
		ON CONFLICT(id) DO UPDATE SET layout_json = ?, updated_at = unixepoch()`,
		string(body), string(body),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

func (s *Server) handleStatus(w http.ResponseWriter, r *http.Request) {
	tracks, albums, artists := db.GetLibraryStats(s.db)

	// Count tracks missing waveforms
	var missingWaveforms int
	s.db.QueryRow("SELECT COUNT(*) FROM tracks WHERE waveform IS NULL OR waveform = ''").Scan(&missingWaveforms)

	// Count tracks missing fingerprints
	var missingFingerprints int
	s.db.QueryRow("SELECT COUNT(*) FROM tracks WHERE file_hash IS NULL OR audio_fingerprint IS NULL").Scan(&missingFingerprints)

	// Count duplicates
	var duplicates int
	s.db.QueryRow("SELECT COUNT(*) FROM tracks WHERE duplicate_of IS NOT NULL").Scan(&duplicates)

	writeJSON(w, http.StatusOK, map[string]any{
		"tracks":               tracks,
		"albums":               albums,
		"artists":              artists,
		"scanning":             false,
		"ffmpeg_available":     waveform.IsAvailable(),
		"fpcalc_available":     fingerprint.IsAvailable(),
		"missing_waveforms":    missingWaveforms,
		"missing_fingerprints": missingFingerprints,
		"duplicates":           duplicates,
	})
}

func (s *Server) handleScan(w http.ResponseWriter, r *http.Request) {
	go func() {
		scanner := indexer.NewScanner(s.db, s.cfg, s.events)
		scanner.ScanAll()
	}()

	writeJSON(w, http.StatusOK, map[string]string{"status": "started"})
}

func (s *Server) handleGetWaveform(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	var waveformData string
	err := s.db.QueryRow("SELECT waveform FROM tracks WHERE id = ?", id).Scan(&waveformData)
	if err != nil {
		writeError(w, http.StatusNotFound, "track not found")
		return
	}

	if waveformData == "" {
		writeJSON(w, http.StatusOK, map[string]any{"waveform": nil})
		return
	}

	// Parse and return as array
	var bars []float64
	if err := json.Unmarshal([]byte(waveformData), &bars); err != nil {
		writeError(w, http.StatusInternalServerError, "invalid waveform data")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"waveform": bars})
}

func (s *Server) handleBackfillWaveforms(w http.ResponseWriter, r *http.Request) {
	s.events.Emit(events.EventScanStarted, "Backfilling waveforms...", nil)

	go func() {
		// Get all tracks without waveforms
		rows, err := s.db.Query(`
			SELECT id, file_path FROM tracks
			WHERE waveform IS NULL OR waveform = ''
		`)
		if err != nil {
			log.Printf("backfill query error: %v", err)
			return
		}
		defer rows.Close()

		var tracks []struct {
			id   int64
			path string
		}
		for rows.Next() {
			var t struct {
				id   int64
				path string
			}
			rows.Scan(&t.id, &t.path)
			tracks = append(tracks, t)
		}

		total := len(tracks)
		s.events.Emit(events.EventScanStarted, fmt.Sprintf("Backfilling %d tracks", total), map[string]any{"total": total})

		for i, t := range tracks {
			wf, err := waveform.Generate(t.path)
			if err != nil {
				log.Printf("waveform error for %s: %v", t.path, err)
				continue
			}

			dur, _ := waveform.GetDuration(t.path)

			s.db.Exec(`
				UPDATE tracks SET waveform = ?, duration_ms = COALESCE(?, duration_ms)
				WHERE id = ?
			`, wf, dur, t.id)

			// Emit batched waveform event
			s.events.EmitWaveformGenerated(filepath.Base(t.path))

			// Emit progress every 50 tracks or at the end
			if (i+1)%50 == 0 || i == total-1 {
				s.events.Emit(events.EventScanCompleted,
					fmt.Sprintf("Backfill progress: %d/%d", i+1, total),
					map[string]any{"current": i + 1, "total": total})
			}
		}

		s.events.Emit(events.EventScanCompleted, "Waveform backfill complete", map[string]any{"total": total})
	}()

	writeJSON(w, http.StatusOK, map[string]string{"status": "started"})
}

func (s *Server) handleMoveFile(w http.ResponseWriter, r *http.Request) {
	var req struct {
		TrackID int64  `json:"track_id"`
		NewPath string `json:"new_path"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	track, err := db.GetTrackByID(s.db, req.TrackID)
	if err != nil {
		writeError(w, http.StatusNotFound, "track not found")
		return
	}

	root := s.cfg.PrimaryMusicDir()
	if root == "" {
		writeError(w, http.StatusBadRequest, "no music directory configured")
		return
	}

	// Validate new path is within music directory
	newFullPath := filepath.Join(root, req.NewPath, filepath.Base(track.FilePath))
	newFullPath = filepath.Clean(newFullPath)

	if !strings.HasPrefix(newFullPath, root) {
		writeError(w, http.StatusForbidden, "target path outside music directory")
		return
	}

	// Check that target directory exists
	targetDir := filepath.Dir(newFullPath)
	if stat, err := os.Stat(targetDir); err != nil || !stat.IsDir() {
		writeError(w, http.StatusBadRequest, "target directory does not exist")
		return
	}

	// Check if file already exists at destination
	if _, err := os.Stat(newFullPath); err == nil {
		writeError(w, http.StatusConflict, "file already exists at destination")
		return
	}

	// Move the file
	if err := os.Rename(track.FilePath, newFullPath); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to move file: "+err.Error())
		return
	}

	// Update database
	_, err = s.db.Exec("UPDATE tracks SET file_path = ? WHERE id = ?", newFullPath, req.TrackID)
	if err != nil {
		// Try to move file back
		os.Rename(newFullPath, track.FilePath)
		writeError(w, http.StatusInternalServerError, "failed to update database")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":   "moved",
		"new_path": newFullPath,
	})

	s.events.Emit(events.EventFileMoved, "Moved: "+filepath.Base(track.FilePath), map[string]any{
		"track_id": req.TrackID,
		"new_path": newFullPath,
	})
}

func (s *Server) handleEvents(w http.ResponseWriter, r *http.Request) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "streaming not supported")
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("Access-Control-Allow-Origin", "*")

	ch := s.events.Subscribe()
	defer s.events.Unsubscribe(ch)

	// Send initial connection event
	fmt.Fprintf(w, "data: {\"type\":\"connected\",\"message\":\"Dev log connected\",\"timestamp\":%d}\n\n", time.Now().Unix())
	flusher.Flush()

	for {
		select {
		case evt, ok := <-ch:
			if !ok {
				return
			}
			data := s.events.ToJSON(evt)
			fmt.Fprintf(w, "data: %s\n\n", data)
			flusher.Flush()
		case <-r.Context().Done():
			return
		}
	}
}

func (s *Server) handleBackfillFingerprints(w http.ResponseWriter, r *http.Request) {
	s.events.Emit(events.EventScanStarted, "Backfilling fingerprints...", nil)

	go func() {
		rows, err := s.db.Query(`
			SELECT id, file_path FROM tracks
			WHERE file_hash IS NULL OR audio_fingerprint IS NULL
		`)
		if err != nil {
			log.Printf("fingerprint backfill query error: %v", err)
			return
		}
		defer rows.Close()

		var tracks []struct {
			id   int64
			path string
		}
		for rows.Next() {
			var t struct {
				id   int64
				path string
			}
			rows.Scan(&t.id, &t.path)
			tracks = append(tracks, t)
		}

		total := len(tracks)
		s.events.Emit(events.EventScanStarted, fmt.Sprintf("Fingerprinting %d tracks", total), map[string]any{"total": total})

		duplicatesFound := 0
		for i, t := range tracks {
			fp, err := fingerprint.Generate(t.path)
			if err != nil {
				log.Printf("fingerprint error for %s: %v", t.path, err)
				continue
			}

			// Check for duplicates
			var duplicateOf *int64
			if fp.FileHash != "" {
				var existingID int64
				err := s.db.QueryRow(
					"SELECT id FROM tracks WHERE file_hash = ? AND id != ?",
					fp.FileHash, t.id,
				).Scan(&existingID)
				if err == nil {
					duplicateOf = &existingID
					duplicatesFound++
				}
			}

			if duplicateOf == nil && fp.AudioFingerprint != "" {
				var existingID int64
				err := s.db.QueryRow(
					"SELECT id FROM tracks WHERE audio_fingerprint = ? AND id != ? AND duplicate_of IS NULL",
					fp.AudioFingerprint, t.id,
				).Scan(&existingID)
				if err == nil {
					duplicateOf = &existingID
					duplicatesFound++
				}
			}

			s.db.Exec(`
				UPDATE tracks SET file_hash = ?, audio_fingerprint = ?, duplicate_of = ?
				WHERE id = ?
			`, fp.FileHash, fp.AudioFingerprint, duplicateOf, t.id)

			if (i+1)%50 == 0 || i == total-1 {
				s.events.Emit(events.EventScanCompleted,
					fmt.Sprintf("Fingerprint progress: %d/%d (%d duplicates)", i+1, total, duplicatesFound),
					map[string]any{"current": i + 1, "total": total, "duplicates": duplicatesFound})
			}
		}

		s.events.Emit(events.EventScanCompleted,
			fmt.Sprintf("Fingerprint backfill complete: %d duplicates found", duplicatesFound),
			map[string]any{"total": total, "duplicates": duplicatesFound})
	}()

	writeJSON(w, http.StatusOK, map[string]string{"status": "started"})
}

func (s *Server) handleListDuplicates(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(`
		SELECT
			d.id, d.file_path, d.title, d.artist, d.album, d.file_size,
			o.id, o.file_path, o.title, o.artist, o.album, o.file_size
		FROM tracks d
		JOIN tracks o ON d.duplicate_of = o.id
		ORDER BY o.id, d.id
	`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	type DuplicatePair struct {
		Duplicate struct {
			ID       int64  `json:"id"`
			FilePath string `json:"file_path"`
			Title    string `json:"title"`
			Artist   string `json:"artist"`
			Album    string `json:"album"`
			FileSize int64  `json:"file_size"`
		} `json:"duplicate"`
		Original struct {
			ID       int64  `json:"id"`
			FilePath string `json:"file_path"`
			Title    string `json:"title"`
			Artist   string `json:"artist"`
			Album    string `json:"album"`
			FileSize int64  `json:"file_size"`
		} `json:"original"`
	}

	var pairs []DuplicatePair
	for rows.Next() {
		var p DuplicatePair
		var dTitle, dArtist, dAlbum, oTitle, oArtist, oAlbum sql.NullString
		err := rows.Scan(
			&p.Duplicate.ID, &p.Duplicate.FilePath, &dTitle, &dArtist, &dAlbum, &p.Duplicate.FileSize,
			&p.Original.ID, &p.Original.FilePath, &oTitle, &oArtist, &oAlbum, &p.Original.FileSize,
		)
		if err != nil {
			continue
		}
		p.Duplicate.Title = dTitle.String
		p.Duplicate.Artist = dArtist.String
		p.Duplicate.Album = dAlbum.String
		p.Original.Title = oTitle.String
		p.Original.Artist = oArtist.String
		p.Original.Album = oAlbum.String
		pairs = append(pairs, p)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"duplicates": pairs,
		"count":      len(pairs),
	})
}

func (s *Server) handleRescanTrack(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)

	track, err := db.GetTrackByID(s.db, id)
	if err != nil {
		writeError(w, http.StatusNotFound, "track not found")
		return
	}

	// Rescan in background
	go func() {
		scanner := indexer.NewScanner(s.db, s.cfg, s.events)
		scanner.ScanFile(track.FilePath)
		s.events.Emit(events.EventTrackAdded, "Rescanned: "+filepath.Base(track.FilePath), map[string]any{
			"track_id": id,
			"path":     track.FilePath,
		})
	}()

	writeJSON(w, http.StatusOK, map[string]string{"status": "rescanning"})
}

func (s *Server) handleListCollections(w http.ResponseWriter, r *http.Request) {
	type Collection struct {
		Path    string `json:"path"`
		Name    string `json:"name"`
		Primary bool   `json:"primary"`
	}

	var collections []Collection
	for _, dir := range s.cfg.Music.Directories {
		name := filepath.Base(dir.Path)
		if name == "/" || name == "." {
			name = "Music"
		}
		collections = append(collections, Collection{
			Path:    dir.Path,
			Name:    name,
			Primary: dir.Primary,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"collections": collections})
}

func (s *Server) handleRescanPath(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path string `json:"path"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request")
		return
	}

	root := s.cfg.PrimaryMusicDir()
	if root == "" {
		writeError(w, http.StatusBadRequest, "no music directory configured")
		return
	}

	fullPath := filepath.Join(root, req.Path)
	fullPath = filepath.Clean(fullPath)

	if !strings.HasPrefix(fullPath, root) {
		writeError(w, http.StatusForbidden, "access denied")
		return
	}

	// Check that path exists and is a directory
	stat, err := os.Stat(fullPath)
	if err != nil || !stat.IsDir() {
		writeError(w, http.StatusNotFound, "directory not found")
		return
	}

	// Rescan in background
	go func() {
		scanner := indexer.NewScanner(s.db, s.cfg, s.events)
		s.events.Emit(events.EventScanStarted, "Rescanning: "+req.Path, map[string]any{"path": req.Path})
		scanner.ScanDirectory(fullPath)
		s.events.Emit(events.EventScanCompleted, "Rescan complete: "+req.Path, map[string]any{"path": req.Path})
	}()

	writeJSON(w, http.StatusOK, map[string]string{"status": "rescanning"})
}
