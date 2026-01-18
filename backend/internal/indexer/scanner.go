package indexer

import (
	"database/sql"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/dhowden/tag"

	"tunes/internal/config"
	"tunes/internal/events"
	"tunes/internal/fingerprint"
	"tunes/internal/models"
	"tunes/internal/waveform"
)

type Scanner struct {
	db     *sql.DB
	cfg    *config.Config
	events *events.Hub
}

func NewScanner(db *sql.DB, cfg *config.Config, hub *events.Hub) *Scanner {
	return &Scanner{db: db, cfg: cfg, events: hub}
}

func (s *Scanner) ScanAll() error {
	s.emitEvent(events.EventScanStarted, "Scan started", nil)

	for _, dir := range s.cfg.Music.Directories {
		log.Printf("[scan] starting scan of %s (primary=%v)", dir.Path, dir.Primary)
		s.emitEvent(events.EventScanStarted, "Scanning: "+dir.Path, map[string]any{"path": dir.Path})

		if err := s.scanDir(dir.Path, dir.Primary); err != nil {
			log.Printf("[scan] error scanning %s: %v", dir.Path, err)
		}
		log.Printf("[scan] finished scan of %s", dir.Path)
	}

	s.emitEvent(events.EventScanCompleted, "Scan completed", nil)
	return nil
}

func (s *Scanner) ScanFile(path string) error {
	dirID, err := s.getMusicDirForPath(path)
	if err != nil {
		return err
	}
	return s.indexFile(path, dirID)
}

func (s *Scanner) ScanDirectory(path string) error {
	dirID, err := s.getMusicDirForPath(path)
	if err != nil {
		return err
	}

	formats := s.cfg.Music.Formats
	return filepath.WalkDir(path, func(fpath string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			return nil
		}

		ext := strings.ToLower(filepath.Ext(fpath))
		if !slices.Contains(formats, ext) {
			return nil
		}

		if err := s.indexFile(fpath, dirID); err != nil {
			log.Printf("error indexing %s: %v", fpath, err)
		}
		return nil
	})
}

func (s *Scanner) getMusicDirForPath(path string) (int64, error) {
	for _, dir := range s.cfg.Music.Directories {
		if strings.HasPrefix(path, dir.Path) {
			return s.ensureMusicDir(dir.Path, dir.Primary)
		}
	}
	// Default to first directory
	if len(s.cfg.Music.Directories) > 0 {
		dir := s.cfg.Music.Directories[0]
		return s.ensureMusicDir(dir.Path, dir.Primary)
	}
	return 0, fmt.Errorf("no music directory found for path: %s", path)
}

func (s *Scanner) emitEvent(eventType events.EventType, message string, data any) {
	if s.events != nil {
		s.events.Emit(eventType, message, data)
	}
}

func (s *Scanner) scanDir(root string, isPrimary bool) error {
	dirID, err := s.ensureMusicDir(root, isPrimary)
	if err != nil {
		return err
	}

	formats := s.cfg.Music.Formats

	return filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			return nil
		}

		ext := strings.ToLower(filepath.Ext(path))
		if !slices.Contains(formats, ext) {
			return nil
		}

		if err := s.indexFile(path, dirID); err != nil {
			log.Printf("error indexing %s: %v", path, err)
		}
		return nil
	})
}

func (s *Scanner) ensureMusicDir(path string, isPrimary bool) (int64, error) {
	var id int64
	err := s.db.QueryRow("SELECT id FROM music_dirs WHERE path = ?", path).Scan(&id)
	if err == nil {
		return id, nil
	}

	primary := 0
	if isPrimary {
		primary = 1
	}

	res, err := s.db.Exec(
		"INSERT INTO music_dirs (path, is_primary) VALUES (?, ?)",
		path, primary,
	)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (s *Scanner) indexFile(path string, musicDirID int64) error {
	info, err := os.Stat(path)
	if err != nil {
		return err
	}

	var existingID int64
	var existingMod int64
	err = s.db.QueryRow(
		"SELECT id, file_modified FROM tracks WHERE file_path = ?", path,
	).Scan(&existingID, &existingMod)

	modTime := info.ModTime().Unix()
	if err == nil && existingMod == modTime {
		log.Printf("[scan] skipping (unchanged): %s", filepath.Base(path))
		return nil
	}

	result, err := s.parseFile(path, info, musicDirID)
	if err != nil {
		return err
	}

	t := result.track
	artStatus := "no art"
	if result.picture != nil {
		artStatus = fmt.Sprintf("art: %s (%d bytes)", result.picture.MIMEType, len(result.picture.Data))
	}

	log.Printf("[scan] %s | artist=%q album=%q title=%q | %s",
		filepath.Base(path),
		t.Artist, t.Album, t.Title,
		artStatus,
	)

	if existingID > 0 {
		return s.updateTrack(existingID, result)
	}
	return s.insertTrack(result)
}

type parseResult struct {
	track            *models.Track
	picture          *tag.Picture
	waveform         string
	fileHash         string
	audioFingerprint string
}

var coverFileNames = []string{
	"cover.jpg", "cover.jpeg", "cover.png",
	"folder.jpg", "folder.jpeg", "folder.png",
	"album.jpg", "album.jpeg", "album.png",
	"front.jpg", "front.jpeg", "front.png",
	"Cover.jpg", "Cover.jpeg", "Cover.png",
	"Folder.jpg", "Folder.jpeg", "Folder.png",
}

func (s *Scanner) parseFile(path string, info os.FileInfo, musicDirID int64) (*parseResult, error) {
	track := &models.Track{
		FilePath:     path,
		FileName:     filepath.Base(path),
		FileSize:     info.Size(),
		FileModified: info.ModTime().Unix(),
		Format:       strings.TrimPrefix(strings.ToLower(filepath.Ext(path)), "."),
	}

	result := &parseResult{track: track}

	f, err := os.Open(path)
	if err != nil {
		return result, nil
	}
	defer f.Close()

	m, err := tag.ReadFrom(f)
	if err != nil {
		return result, nil
	}

	track.Title = m.Title()
	track.Artist = m.Artist()
	track.Album = m.Album()
	track.AlbumArtist = m.AlbumArtist()
	track.Genre = m.Genre()
	track.Year = m.Year()

	trackNum, _ := m.Track()
	track.TrackNum = trackNum

	discNum, _ := m.Disc()
	track.DiscNum = discNum

	// Extract album art - first try embedded
	if pic := m.Picture(); pic != nil {
		result.picture = pic
	} else {
		// Look for cover file in same directory
		result.picture = findCoverFile(filepath.Dir(path))
	}

	// Generate waveform and get duration using ffmpeg
	if waveform.IsAvailable() {
		if wf, err := waveform.Generate(path); err == nil {
			result.waveform = wf
		}
		if dur, err := waveform.GetDuration(path); err == nil {
			track.DurationMs = int(dur)
		}
	}

	// Generate fingerprints for duplicate detection
	if fp, err := fingerprint.Generate(path); err == nil {
		result.fileHash = fp.FileHash
		result.audioFingerprint = fp.AudioFingerprint
	}

	return result, nil
}

func (s *Scanner) emitWaveform(filename string) {
	if s.events != nil {
		s.events.EmitWaveformGenerated(filename)
	}
}

func findCoverFile(dir string) *tag.Picture {
	for _, name := range coverFileNames {
		coverPath := filepath.Join(dir, name)
		data, err := os.ReadFile(coverPath)
		if err != nil {
			continue
		}

		mime := "image/jpeg"
		ext := strings.ToLower(filepath.Ext(name))
		if ext == ".png" {
			mime = "image/png"
		}

		return &tag.Picture{
			Data:     data,
			MIMEType: mime,
		}
	}
	return nil
}

func (s *Scanner) insertTrack(r *parseResult) error {
	t := r.track
	artistID := s.ensureArtist(t.Artist)
	albumID := s.ensureAlbum(t.Album, artistID, t.Year, r.picture)

	// Check for duplicates
	var duplicateOf *int64
	if r.fileHash != "" {
		// Check for exact file duplicate
		var existingID int64
		err := s.db.QueryRow(
			"SELECT id FROM tracks WHERE file_hash = ? AND file_path != ?",
			r.fileHash, t.FilePath,
		).Scan(&existingID)
		if err == nil {
			log.Printf("[scan] exact duplicate (same file hash): %s duplicates track %d", t.FileName, existingID)
			duplicateOf = &existingID
		}
	}

	if duplicateOf == nil && r.audioFingerprint != "" {
		// Check for audio content duplicate (same song, different file)
		var existingID int64
		err := s.db.QueryRow(
			"SELECT id FROM tracks WHERE audio_fingerprint = ? AND file_path != ? AND duplicate_of IS NULL",
			r.audioFingerprint, t.FilePath,
		).Scan(&existingID)
		if err == nil {
			log.Printf("[scan] audio duplicate (same fingerprint): %s duplicates track %d", t.FileName, existingID)
			duplicateOf = &existingID
		}
	}

	_, err := s.db.Exec(`
		INSERT INTO tracks (
			file_path, file_name, file_size, file_modified,
			title, artist, album, album_artist,
			track_num, disc_num, year, genre,
			format, artist_id, album_id, duration_ms, waveform,
			file_hash, audio_fingerprint, duplicate_of
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		t.FilePath, t.FileName, t.FileSize, t.FileModified,
		t.Title, t.Artist, t.Album, t.AlbumArtist,
		t.TrackNum, t.DiscNum, t.Year, t.Genre,
		t.Format, artistID, albumID, t.DurationMs, r.waveform,
		nullIfEmpty(r.fileHash), nullIfEmpty(r.audioFingerprint), duplicateOf,
	)

	if err == nil && s.events != nil {
		s.events.EmitTrackAdded(t.FileName)
		if r.waveform != "" {
			s.emitWaveform(t.FileName)
		}
	}

	return err
}

func (s *Scanner) updateTrack(id int64, r *parseResult) error {
	t := r.track
	artistID := s.ensureArtist(t.Artist)
	albumID := s.ensureAlbum(t.Album, artistID, t.Year, r.picture)

	_, err := s.db.Exec(`
		UPDATE tracks SET
			file_name = ?, file_size = ?, file_modified = ?,
			title = ?, artist = ?, album = ?, album_artist = ?,
			track_num = ?, disc_num = ?, year = ?, genre = ?,
			format = ?, artist_id = ?, album_id = ?,
			duration_ms = COALESCE(?, duration_ms),
			waveform = COALESCE(?, waveform),
			file_hash = COALESCE(?, file_hash),
			audio_fingerprint = COALESCE(?, audio_fingerprint)
		WHERE id = ?`,
		t.FileName, t.FileSize, t.FileModified,
		t.Title, t.Artist, t.Album, t.AlbumArtist,
		t.TrackNum, t.DiscNum, t.Year, t.Genre,
		t.Format, artistID, albumID,
		nullIfZero(t.DurationMs), nullIfEmpty(r.waveform),
		nullIfEmpty(r.fileHash), nullIfEmpty(r.audioFingerprint),
		id,
	)
	return err
}

func nullIfZero(v int) any {
	if v == 0 {
		return nil
	}
	return v
}

func nullIfEmpty(v string) any {
	if v == "" {
		return nil
	}
	return v
}

func (s *Scanner) ensureArtist(name string) *int64 {
	if name == "" {
		return nil
	}

	var id int64
	err := s.db.QueryRow("SELECT id FROM artists WHERE name = ?", name).Scan(&id)
	if err == nil {
		return &id
	}

	res, err := s.db.Exec("INSERT OR IGNORE INTO artists (name) VALUES (?)", name)
	if err != nil {
		return nil
	}

	id, err = res.LastInsertId()
	if err != nil || id == 0 {
		s.db.QueryRow("SELECT id FROM artists WHERE name = ?", name).Scan(&id)
	}
	return &id
}

func (s *Scanner) ensureAlbum(title string, artistID *int64, year int, pic *tag.Picture) *int64 {
	if title == "" {
		return nil
	}

	var id int64
	var hasArt bool
	var err error

	if artistID != nil {
		err = s.db.QueryRow(
			"SELECT id, (art IS NOT NULL) FROM albums WHERE title = ? AND artist_id = ?",
			title, *artistID,
		).Scan(&id, &hasArt)
	} else {
		err = s.db.QueryRow(
			"SELECT id, (art IS NOT NULL) FROM albums WHERE title = ? AND artist_id IS NULL",
			title,
		).Scan(&id, &hasArt)
	}

	if err == nil {
		// Album exists, update art if we have it and album doesn't
		if pic != nil && !hasArt {
			s.db.Exec("UPDATE albums SET art = ?, art_mime = ? WHERE id = ?",
				pic.Data, pic.MIMEType, id)
		}
		return &id
	}

	// Insert new album
	var artData []byte
	var artMime string
	if pic != nil {
		artData = pic.Data
		artMime = pic.MIMEType
	}

	res, err := s.db.Exec(
		"INSERT OR IGNORE INTO albums (title, artist_id, year, art, art_mime) VALUES (?, ?, ?, ?, ?)",
		title, artistID, year, artData, artMime,
	)
	if err != nil {
		return nil
	}

	id, err = res.LastInsertId()
	if err != nil || id == 0 {
		if artistID != nil {
			s.db.QueryRow(
				"SELECT id FROM albums WHERE title = ? AND artist_id = ?",
				title, *artistID,
			).Scan(&id)
		}
	}
	return &id
}
