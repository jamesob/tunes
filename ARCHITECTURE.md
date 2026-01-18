# Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser                                  │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    React Frontend                        │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐              │    │
│  │  │  Stores  │  │  Panes   │  │  Player  │              │    │
│  │  │ (Zustand)│  │Components│  │ Controls │              │    │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘              │    │
│  │       │             │             │                     │    │
│  │       └─────────────┼─────────────┘                     │    │
│  │                     │                                    │    │
│  │              ┌──────┴──────┐                            │    │
│  │              │ API Client  │                            │    │
│  │              │ (client.ts) │                            │    │
│  │              └──────┬──────┘                            │    │
│  └─────────────────────┼───────────────────────────────────┘    │
└────────────────────────┼────────────────────────────────────────┘
                         │ HTTP/SSE
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Go Backend                                  │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    Chi Router                            │    │
│  │                   (router.go)                            │    │
│  └────────────────────────┬────────────────────────────────┘    │
│                           │                                      │
│  ┌────────────────────────┼────────────────────────────────┐    │
│  │                   Handlers                               │    │
│  │                 (handlers.go)                            │    │
│  └───┬────────┬────────┬────────┬────────┬────────┬───────┘    │
│      │        │        │        │        │        │             │
│      ▼        ▼        ▼        ▼        ▼        ▼             │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐        │
│  │  DB  │ │Index │ │ Wave │ │Finger│ │Events│ │Config│        │
│  │      │ │ er   │ │ form │ │print │ │ Hub  │ │      │        │
│  └──┬───┘ └──────┘ └──────┘ └──────┘ └──┬───┘ └──────┘        │
│     │                                    │                      │
│     ▼                                    ▼                      │
│  ┌──────┐                          ┌──────────┐                │
│  │SQLite│                          │   SSE    │                │
│  │ FTS5 │                          │ Clients  │                │
│  └──────┘                          └──────────┘                │
└─────────────────────────────────────────────────────────────────┘
                         │
                         ▼
              ┌──────────────────┐
              │   File System    │
              │  (Music Files)   │
              └──────────────────┘
```

## Frontend Architecture

### Component Hierarchy

```
App.tsx
├── Sidebar.tsx                    # Navigation and pane type selector
├── PaneContainer.tsx              # Multi-pane layout manager
│   └── Pane (dynamic)
│       ├── FileBrowserPane.tsx    # Directory tree navigation
│       ├── TrackListPane.tsx      # Generic track list
│       ├── AlbumsPane.tsx         # Album grid/list
│       ├── ArtistsPane.tsx        # Artist list
│       ├── GenresPane.tsx         # Genre tree
│       ├── PlaylistPane.tsx       # Playlist management
│       ├── SearchResultsPane.tsx  # Search results
│       ├── QueuePane.tsx          # Play queue
│       └── DevLogPane.tsx         # System event log
├── Player.tsx                     # Playback controls
│   ├── ProgressBar.tsx
│   ├── VolumeControl.tsx
│   └── TrackInfo.tsx
└── SearchOverlay.tsx              # Ctrl+K command palette (cmdk)
```

### State Management (Zustand Stores)

```
stores/
├── player.ts      # Current track, playback state, volume
│   ├── currentTrack: Track | null
│   ├── isPlaying: boolean
│   ├── volume: number
│   ├── progress: number
│   └── actions: play(), pause(), seek(), setVolume()
│
├── queue.ts       # Play queue management
│   ├── queue: Track[]
│   ├── history: Track[]
│   └── actions: addToQueue(), playNext(), clearQueue()
│
└── panes.ts       # UI layout state
    ├── panes: Pane[]
    ├── activePane: string
    └── actions: addPane(), removePane(), updatePane()
```

### Data Flow

```
User Action → Component → Store Action → State Update → Re-render
                │
                ▼
            API Client → Backend → Response → Store Update
                │
                ▼
            React Query Cache (automatic invalidation)
```

## Backend Architecture

### Request Flow

```
HTTP Request
    │
    ▼
Chi Router (router.go)
    │ Route matching
    ▼
Middleware Stack
    │ ├── Logger
    │ ├── Recoverer
    │ └── CORS
    ▼
Handler (handlers.go)
    │
    ├──▶ DB Queries (queries.go)
    │        │
    │        ▼
    │    SQLite Database
    │
    ├──▶ Indexer (scanner.go)
    │        │
    │        ▼
    │    File System Scan
    │
    ├──▶ External Tools
    │        ├── ffmpeg (waveform)
    │        └── fpcalc (fingerprint)
    │
    └──▶ Event Hub (hub.go)
             │
             ▼
         SSE Broadcast
```

### Package Dependencies

```
cmd/tunes/main.go
    │
    ├── internal/config      # YAML config parsing
    ├── internal/db          # Database connection, schema, queries
    ├── internal/api         # HTTP handlers and routing
    │   ├── uses: db, config, events, indexer, waveform, fingerprint
    │   └── provides: HTTP server
    ├── internal/indexer     # File scanning and metadata extraction
    │   ├── uses: db, config, events, waveform, fingerprint
    │   └── provides: ScanAll()
    ├── internal/events      # Pub/sub event system
    │   └── provides: Hub, Subscribe(), Emit()
    ├── internal/waveform    # Audio waveform generation
    │   ├── uses: ffmpeg (external)
    │   └── provides: Generate(), GetDuration()
    ├── internal/fingerprint # Audio fingerprinting
    │   ├── uses: fpcalc (external)
    │   └── provides: Generate(), GenerateFileHash()
    └── internal/models      # Data structures
```

## Database Schema

### Entity Relationship

```
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│   artists   │       │   albums    │       │   tracks    │
├─────────────┤       ├─────────────┤       ├─────────────┤
│ id (PK)     │◄──┐   │ id (PK)     │◄──┐   │ id (PK)     │
│ name        │   │   │ title       │   │   │ file_path   │
│ musicbrainz │   └───┤ artist_id   │   └───┤ album_id    │
└─────────────┘       │ year        │       │ artist_id   │
                      │ art (BLOB)  │       │ title       │
                      └─────────────┘       │ duration_ms │
                                            │ waveform    │
┌─────────────┐       ┌─────────────┐       │ file_hash   │
│  playlists  │       │playlist_trks│       │ fingerprint │
├─────────────┤       ├─────────────┤       │ duplicate_of│──┐
│ id (PK)     │◄──────┤ playlist_id │   ┌───┤ (self-ref)  │◄─┘
│ name        │       │ track_id    │───┘   └─────────────┘
│ user_id     │       │ position    │
└─────────────┘       └─────────────┘
        │
        │             ┌─────────────┐
        │             │ tracks_fts  │ (FTS5 Virtual Table)
        │             ├─────────────┤
        │             │ title       │
        │             │ artist      │
        │             │ album       │
        │             │ file_name   │
        │             └─────────────┘
        │
        ▼
┌─────────────┐
│    users    │
├─────────────┤
│ id (PK)     │
│ username    │
│ password    │
└─────────────┘
```

### Key Indexes

| Table | Index | Purpose |
|-------|-------|---------|
| tracks | idx_tracks_artist | Artist lookups |
| tracks | idx_tracks_album | Album lookups |
| tracks | idx_tracks_genre | Genre filtering |
| tracks | idx_tracks_file_hash | Exact duplicate detection |
| tracks | idx_tracks_fingerprint | Audio duplicate detection |
| tracks | idx_tracks_duplicate_of | Finding duplicates of a track |

## Event System

### Server-Sent Events Flow

```
Backend Event                    Frontend
    │
    ▼
hub.Emit(type, message, data)
    │
    ▼
hub.broadcast() ──────────────▶ EventSource('/api/events')
    │                                   │
    │                                   ▼
    │                           DevLogPane.tsx
    │                                   │
    │                                   ▼
    │                           setEvents([...events, newEvent])
    │
    ▼
Event Types:
├── connected         # SSE connection established
├── scan_started      # Library scan began
├── scan_completed    # Library scan finished
├── track_added       # New track indexed
├── tracks_batch      # Batch of tracks added
├── waveform_generated
├── waveform_batch
├── playlist_saved
├── file_moved
└── migration         # Database migration applied
```

## Audio Processing Pipeline

### Track Indexing

```
File Discovery (filepath.WalkDir)
    │
    ▼
Format Check (.mp3, .flac, .m4a, .ogg, .opus, .wav)
    │
    ▼
Modification Check (skip if unchanged)
    │
    ▼
┌───────────────────────────────────────┐
│           Parallel Processing          │
├───────────────────────────────────────┤
│  ┌─────────────┐   ┌─────────────┐   │
│  │  Tag Read   │   │  Waveform   │   │
│  │ (dhowden)   │   │  (ffmpeg)   │   │
│  └──────┬──────┘   └──────┬──────┘   │
│         │                  │          │
│  ┌──────┴──────┐   ┌──────┴──────┐   │
│  │ Fingerprint │   │  Duration   │   │
│  │  (fpcalc)   │   │  (ffprobe)  │   │
│  └──────┬──────┘   └──────┬──────┘   │
└─────────┼─────────────────┼──────────┘
          │                 │
          ▼                 ▼
    ┌─────────────────────────────┐
    │     Duplicate Detection      │
    │  1. Check file_hash match    │
    │  2. Check fingerprint match  │
    │  3. Set duplicate_of if dup  │
    └──────────────┬──────────────┘
                   │
                   ▼
            Insert/Update DB
                   │
                   ▼
            Emit track_added event
```

## Configuration

### config.yaml Structure

```yaml
server:
  host: "0.0.0.0"      # Bind address
  port: "8080"         # HTTP port

database:
  path: "./data/tunes.db"  # SQLite file path

music:
  directories:
    - path: "/music"   # Absolute path to music
      primary: true    # Used as file browser root
    - path: "/more-music"
      primary: false
  formats:             # Supported extensions
    - ".mp3"
    - ".flac"
    - ".m4a"
    - ".ogg"
    - ".opus"
    - ".wav"

indexer:
  scan_on_startup: true   # Scan when server starts
  watch_changes: true     # (planned) inotify watching
```

## Docker Environment

### Container Communication

```
┌─────────────────────────────────────────────────────────┐
│                    docker-compose                        │
│                                                          │
│  ┌──────────────────┐      ┌──────────────────┐        │
│  │     frontend     │      │     backend      │        │
│  │   (Vite Dev)     │─────▶│   (Go + Air)     │        │
│  │   Port 5173      │ /api │   Port 8080      │        │
│  └────────┬─────────┘      └────────┬─────────┘        │
│           │                         │                   │
│           │    ┌────────────────────┘                   │
│           │    │                                        │
│           ▼    ▼                                        │
│  ┌─────────────────────────────────────────────┐       │
│  │              Volumes                         │       │
│  │  ./frontend/src  →  /app/frontend/src       │       │
│  │  ./backend       →  /app/backend            │       │
│  │  ./config.yaml   →  /app/config.yaml        │       │
│  │  ./data          →  /app/data               │       │
│  │  /path/to/music  →  /music (readonly)       │       │
│  └─────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘
```

### Build vs Dev Containers

| Aspect | Development | Production |
|--------|-------------|------------|
| Backend | Air hot reload | Compiled binary |
| Frontend | Vite dev server | Static build |
| Source | Mounted volumes | Copied into image |
| Tools | Full dev tools | Minimal runtime |
