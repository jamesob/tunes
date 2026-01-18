package db

import (
	"database/sql"
	"log"
	"os"
	"path/filepath"

	_ "github.com/mattn/go-sqlite3"
)

func Open(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return nil, err
	}

	db, err := sql.Open("sqlite3", path+"?_foreign_keys=on&_journal_mode=WAL")
	if err != nil {
		return nil, err
	}

	if err := db.Ping(); err != nil {
		return nil, err
	}

	return db, nil
}

func Migrate(db *sql.DB) error {
	if _, err := db.Exec(schema); err != nil {
		return err
	}

	// Migrations for existing databases (silently fail if column already exists)
	migrations := []struct {
		sql  string
		name string
	}{
		{"ALTER TABLE tracks ADD COLUMN waveform TEXT", "waveform"},
		{"ALTER TABLE tracks ADD COLUMN file_hash TEXT", "file_hash"},
		{"ALTER TABLE tracks ADD COLUMN audio_fingerprint TEXT", "audio_fingerprint"},
		{"ALTER TABLE tracks ADD COLUMN duplicate_of INTEGER REFERENCES tracks(id) ON DELETE SET NULL", "duplicate_of"},
	}

	for _, m := range migrations {
		if _, err := db.Exec(m.sql); err == nil {
			log.Printf("[migrate] added %s column to tracks table", m.name)
		}
	}

	// Create indexes (silently fail if already exists)
	db.Exec("CREATE INDEX IF NOT EXISTS idx_tracks_file_hash ON tracks(file_hash)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_tracks_fingerprint ON tracks(audio_fingerprint)")
	db.Exec("CREATE INDEX IF NOT EXISTS idx_tracks_duplicate_of ON tracks(duplicate_of)")

	return nil
}

const schema = `
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER DEFAULT (unixepoch()),
    last_login INTEGER
);

CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS music_dirs (
    id INTEGER PRIMARY KEY,
    path TEXT UNIQUE NOT NULL,
    is_primary INTEGER DEFAULT 0,
    last_scan INTEGER
);

CREATE TABLE IF NOT EXISTS artists (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    musicbrainz_id TEXT,
    UNIQUE(name)
);

CREATE TABLE IF NOT EXISTS albums (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    artist_id INTEGER REFERENCES artists(id),
    year INTEGER,
    musicbrainz_id TEXT,
    art BLOB,
    art_mime TEXT,
    UNIQUE(title, artist_id)
);

CREATE TABLE IF NOT EXISTS tracks (
    id INTEGER PRIMARY KEY,
    file_path TEXT UNIQUE NOT NULL,
    file_name TEXT NOT NULL,
    file_size INTEGER,
    file_modified INTEGER,
    music_dir_id INTEGER REFERENCES music_dirs(id),
    title TEXT,
    artist TEXT,
    album TEXT,
    album_artist TEXT,
    track_num INTEGER,
    disc_num INTEGER,
    year INTEGER,
    genre TEXT,
    duration_ms INTEGER,
    artist_id INTEGER REFERENCES artists(id),
    album_id INTEGER REFERENCES albums(id),
    musicbrainz_track_id TEXT,
    play_count INTEGER DEFAULT 0,
    last_played INTEGER,
    date_added INTEGER DEFAULT (unixepoch()),
    format TEXT,
    bitrate INTEGER,
    sample_rate INTEGER,
    waveform TEXT,
    file_hash TEXT,
    audio_fingerprint TEXT,
    duplicate_of INTEGER REFERENCES tracks(id) ON DELETE SET NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS tracks_fts USING fts5(
    title, artist, album, album_artist, genre, file_name, file_path,
    content=tracks,
    content_rowid=id
);

CREATE TRIGGER IF NOT EXISTS tracks_ai AFTER INSERT ON tracks BEGIN
    INSERT INTO tracks_fts(rowid, title, artist, album, album_artist, genre, file_name, file_path)
    VALUES (new.id, new.title, new.artist, new.album, new.album_artist, new.genre, new.file_name, new.file_path);
END;

CREATE TRIGGER IF NOT EXISTS tracks_ad AFTER DELETE ON tracks BEGIN
    INSERT INTO tracks_fts(tracks_fts, rowid, title, artist, album, album_artist, genre, file_name, file_path)
    VALUES ('delete', old.id, old.title, old.artist, old.album, old.album_artist, old.genre, old.file_name, old.file_path);
END;

CREATE TRIGGER IF NOT EXISTS tracks_au AFTER UPDATE ON tracks BEGIN
    INSERT INTO tracks_fts(tracks_fts, rowid, title, artist, album, album_artist, genre, file_name, file_path)
    VALUES ('delete', old.id, old.title, old.artist, old.album, old.album_artist, old.genre, old.file_name, old.file_path);
    INSERT INTO tracks_fts(rowid, title, artist, album, album_artist, genre, file_name, file_path)
    VALUES (new.id, new.title, new.artist, new.album, new.album_artist, new.genre, new.file_name, new.file_path);
END;

CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id),
    created_at INTEGER DEFAULT (unixepoch()),
    updated_at INTEGER
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER REFERENCES playlists(id) ON DELETE CASCADE,
    track_id INTEGER REFERENCES tracks(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    added_at INTEGER DEFAULT (unixepoch()),
    PRIMARY KEY (playlist_id, track_id)
);

CREATE TABLE IF NOT EXISTS play_history (
    id INTEGER PRIMARY KEY,
    track_id INTEGER REFERENCES tracks(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id),
    played_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS pane_layouts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    layout_json TEXT NOT NULL,
    updated_at INTEGER DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist_id);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album_id);
CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);
CREATE INDEX IF NOT EXISTS idx_tracks_date_added ON tracks(date_added);
CREATE INDEX IF NOT EXISTS idx_tracks_last_played ON tracks(last_played);
CREATE INDEX IF NOT EXISTS idx_play_history_track ON play_history(track_id);
CREATE INDEX IF NOT EXISTS idx_play_history_played ON play_history(played_at);

INSERT OR IGNORE INTO users (id, username, password_hash) VALUES (1, 'admin', '');
`
