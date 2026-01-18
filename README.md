# tunes

A music server and player for autist DJs. Multi-pane interface, fuzzy search, quick
queueing, fast playlist building, waveforms, and comprehensive metadata indexing.

![tunes interface](tunes.png)

## Overview

Tunes provides a dense, keyboard-driven interface inspired by tmux and tiling window managers. Multiple panes display different views of your collection simultaneously: file browsers, playlists, queue, album art, and activity logs. Tracks can be dragged between any panes. The backend indexes all metadata and provides full-text search across tags, filenames, and paths.

> [!NOTE]
> This project was largely written by Claude (Anthropic), guided by human direction. 
> The code, architecture, and this documentation were generated through iterative LLM 
> prompting and lightly modified by a human (me).

## What Makes It Different

Most music players optimize for simplicity. Tunes optimizes for power users who want to
see and manipulate multiple views simultaneously. The multi-pane interface eliminates
context switching between browsing, queue management, and playlist editing.
Drag-and-drop is first-class: any track can go anywhere without menus. The interface is
deliberately dense, using space efficiently rather than hiding information behind
navigation.

## Features

**Multi-Pane Interface**
- Arbitrary number of resizable panes in a grid layout
- Pane types: file browser, playlist, queue, now playing, collection browser, dev log
- Drag panes to reorder; close with X or keyboard
- Panes persist across sessions

**Search**
- Ctrl+K command palette with fuzzy search
- Searches track titles, artists, albums, filenames, paths
- Full-text search powered by SQLite FTS5
- Results open in a new pane or focus existing

**Playback**
- Real-time waveform visualization
- Queue with history tracking
- Play next / add to queue via right-click or drag
- Gapless playback support
- Volume control with visual feedback

**Library Management**
- Multiple music directory support
- Automatic scanning on startup
- File system watching for new additions
- Metadata extraction from ID3/Vorbis tags
- Album art extraction and caching

**Interface**
- Dark mode (system preference or manual toggle)
- Condensed and full track display modes
- Monospace aesthetic with minimal chrome
- Keyboard navigation between panes

## Requirements

- Docker and Docker Compose
- Music files in supported formats: MP3, FLAC, M4A, OGG, Opus, WAV

## Quick Start

1. Clone the repository:
```bash
git clone https://github.com/youruser/tunes.git
cd tunes
```

2. Configure your music directory in `docker-compose.yml`:
```yaml
volumes:
  - /path/to/your/music:/music:ro
```

3. Start the services:
```bash
docker-compose up
```

4. Open http://localhost:5173 in your browser.

The backend runs on port 8080, frontend on 5173. Initial scan runs automatically.

## Configuration

Edit `config.yaml`:

```yaml
server:
  host: "0.0.0.0"
  port: "8080"

database:
  path: "/app/data/tunes.db"

music:
  directories:
    - path: "/music"
      primary: true

  formats:
    - ".mp3"
    - ".flac"
    - ".m4a"
    - ".ogg"
    - ".opus"
    - ".wav"

indexer:
  scan_on_startup: true
  watch_changes: true
```

Multiple directories can be specified. The primary directory is the default for file browser panes.

## Usage

**Keyboard Shortcuts**
- `Ctrl+K` / `Cmd+K` - Open search
- `Escape` - Close overlays
- `X` - Close focused pane
- `O` - Open new pane

**Mouse**
- Click track to play
- Right-click for context menu (play, queue, add to playlist)
- Drag tracks between panes
- Drag pane headers to reorder

**Queue Management**
- Drag to queue pane to append
- Drop between tracks to insert at position
- Drag within queue to reorder
- Playing from a playlist links it to the queue; edits propagate

## Architecture

- **Frontend**: React, TypeScript, Tailwind CSS, Zustand, TanStack Query, dnd-kit
- **Backend**: Go, Chi router, SQLite with FTS5
- **Communication**: REST API, Server-Sent Events for real-time updates

## Development

Run with hot reloading:

```bash
docker-compose up
```

Frontend changes reflect immediately. Backend rebuilds on file changes.

Run outside Docker:

```bash
# Backend
cd backend
go run ./cmd/server

# Frontend
cd frontend
npm install
npm run dev
```

## License

MIT
