package api

import (
	"database/sql"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"tunes/internal/config"
	"tunes/internal/events"
)

type Server struct {
	db     *sql.DB
	cfg    *config.Config
	events *events.Hub
}

func NewRouter(db *sql.DB, cfg *config.Config, hub *events.Hub) http.Handler {
	s := &Server{db: db, cfg: cfg, events: hub}

	r := chi.NewRouter()

	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:5173", "http://127.0.0.1:5173"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Route("/api", func(r chi.Router) {
		r.Get("/health", s.handleHealth)

		r.Route("/tracks", func(r chi.Router) {
			r.Get("/", s.handleListTracks)
			r.Get("/{id}", s.handleGetTrack)
			r.Get("/{id}/stream", s.handleStreamTrack)
			r.Get("/{id}/waveform", s.handleGetWaveform)
			r.Post("/{id}/rescan", s.handleRescanTrack)
			r.Post("/move", s.handleMoveFile)
		})

		r.Route("/browse", func(r chi.Router) {
			r.Get("/", s.handleBrowse)
			r.Post("/rescan", s.handleRescanPath)
		})

		r.Get("/collections", s.handleListCollections)

		r.Route("/search", func(r chi.Router) {
			r.Get("/", s.handleSearch)
		})

		r.Route("/albums", func(r chi.Router) {
			r.Get("/", s.handleListAlbums)
			r.Get("/{id}", s.handleGetAlbum)
			r.Get("/{id}/art", s.handleAlbumArt)
		})

		r.Route("/artists", func(r chi.Router) {
			r.Get("/", s.handleListArtists)
			r.Get("/{id}", s.handleGetArtist)
		})

		r.Route("/genres", func(r chi.Router) {
			r.Get("/", s.handleListGenres)
			r.Get("/{name}/tracks", s.handleGenreTracks)
		})

		r.Route("/playlists", func(r chi.Router) {
			r.Get("/", s.handleListPlaylists)
			r.Post("/", s.handleCreatePlaylist)
			r.Get("/{id}", s.handleGetPlaylist)
			r.Put("/{id}", s.handleUpdatePlaylist)
			r.Delete("/{id}", s.handleDeletePlaylist)
			r.Post("/{id}/tracks", s.handleAddPlaylistTrack)
			r.Put("/{id}/tracks", s.handleSetPlaylistTracks)
			r.Delete("/{id}/tracks/{trackId}", s.handleRemovePlaylistTrack)
		})

		r.Route("/views", func(r chi.Router) {
			r.Get("/recent", s.handleRecentTracks)
			r.Get("/unplayed", s.handleUnplayedTracks)
		})

		r.Route("/layout", func(r chi.Router) {
			r.Get("/", s.handleGetLayout)
			r.Put("/", s.handleSaveLayout)
		})

		r.Route("/system", func(r chi.Router) {
			r.Get("/status", s.handleStatus)
			r.Post("/scan", s.handleScan)
			r.Post("/backfill-waveforms", s.handleBackfillWaveforms)
			r.Post("/backfill-fingerprints", s.handleBackfillFingerprints)
		})

		r.Route("/duplicates", func(r chi.Router) {
			r.Get("/", s.handleListDuplicates)
		})

		r.Get("/events", s.handleEvents)
	})

	return r
}
