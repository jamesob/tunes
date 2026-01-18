package events

import (
	"encoding/json"
	"strconv"
	"sync"
	"time"
)

type EventType string

const (
	EventScanStarted      EventType = "scan_started"
	EventScanCompleted    EventType = "scan_completed"
	EventTrackAdded       EventType = "track_added"
	EventTracksBatch      EventType = "tracks_batch"
	EventWaveformGenerated EventType = "waveform_generated"
	EventWaveformBatch    EventType = "waveform_batch"
	EventPlaylistSaved    EventType = "playlist_saved"
	EventFileMoved        EventType = "file_moved"
	EventAPIRequest       EventType = "api_request"
	EventMigration        EventType = "migration"
)

type Event struct {
	Type      EventType `json:"type"`
	Timestamp int64     `json:"timestamp"`
	Message   string    `json:"message"`
	Data      any       `json:"data,omitempty"`
}

type Hub struct {
	mu          sync.RWMutex
	subscribers map[chan Event]struct{}
	history     []Event
	historyMax  int

	// Batch accumulator for track additions
	batchMu      sync.Mutex
	pendingBatch []string
	batchTimer   *time.Timer

	// Batch accumulator for waveform generation
	waveformMu      sync.Mutex
	pendingWaveforms []string
	waveformTimer   *time.Timer
}

func NewHub() *Hub {
	return &Hub{
		subscribers: make(map[chan Event]struct{}),
		history:     make([]Event, 0, 100),
		historyMax:  100,
	}
}

func (h *Hub) Subscribe() chan Event {
	h.mu.Lock()
	defer h.mu.Unlock()

	ch := make(chan Event, 64)
	h.subscribers[ch] = struct{}{}

	// Send recent history to new subscriber
	for _, evt := range h.history {
		select {
		case ch <- evt:
		default:
		}
	}

	return ch
}

func (h *Hub) Unsubscribe(ch chan Event) {
	h.mu.Lock()
	defer h.mu.Unlock()

	delete(h.subscribers, ch)
	close(ch)
}

func (h *Hub) Publish(evt Event) {
	if evt.Timestamp == 0 {
		evt.Timestamp = time.Now().Unix()
	}

	h.mu.Lock()
	// Add to history
	h.history = append(h.history, evt)
	if len(h.history) > h.historyMax {
		h.history = h.history[1:]
	}

	// Send to all subscribers
	for ch := range h.subscribers {
		select {
		case ch <- evt:
		default:
			// Drop if channel is full
		}
	}
	h.mu.Unlock()
}

func (h *Hub) Emit(eventType EventType, message string, data any) {
	h.Publish(Event{
		Type:      eventType,
		Timestamp: time.Now().Unix(),
		Message:   message,
		Data:      data,
	})
}

// EmitTrackAdded batches track additions to avoid flooding the log
func (h *Hub) EmitTrackAdded(filename string) {
	h.batchMu.Lock()
	defer h.batchMu.Unlock()

	h.pendingBatch = append(h.pendingBatch, filename)

	// Reset timer
	if h.batchTimer != nil {
		h.batchTimer.Stop()
	}

	// Flush after 500ms of no new tracks, or immediately if batch is large
	if len(h.pendingBatch) >= 50 {
		h.flushBatch()
	} else {
		h.batchTimer = time.AfterFunc(500*time.Millisecond, func() {
			h.batchMu.Lock()
			h.flushBatch()
			h.batchMu.Unlock()
		})
	}
}

func (h *Hub) flushBatch() {
	if len(h.pendingBatch) == 0 {
		return
	}

	count := len(h.pendingBatch)
	var message string
	var data any

	if count == 1 {
		message = "Added: " + h.pendingBatch[0]
		data = map[string]any{"filename": h.pendingBatch[0]}
	} else if count <= 5 {
		message = "Added " + strconv.Itoa(count) + " tracks"
		data = map[string]any{"count": count, "files": h.pendingBatch}
	} else {
		// Show first 3 and count
		preview := h.pendingBatch[:3]
		message = "Added " + strconv.Itoa(count) + " tracks (" + preview[0] + ", " + preview[1] + ", ...)"
		data = map[string]any{"count": count, "preview": preview}
	}

	h.Publish(Event{
		Type:      EventTracksBatch,
		Timestamp: time.Now().Unix(),
		Message:   message,
		Data:      data,
	})

	h.pendingBatch = nil
}

// EmitWaveformGenerated batches waveform generation events
func (h *Hub) EmitWaveformGenerated(filename string) {
	h.waveformMu.Lock()
	defer h.waveformMu.Unlock()

	h.pendingWaveforms = append(h.pendingWaveforms, filename)

	if h.waveformTimer != nil {
		h.waveformTimer.Stop()
	}

	// Flush after 500ms of no new waveforms, or immediately if batch is large
	if len(h.pendingWaveforms) >= 20 {
		h.flushWaveforms()
	} else {
		h.waveformTimer = time.AfterFunc(500*time.Millisecond, func() {
			h.waveformMu.Lock()
			h.flushWaveforms()
			h.waveformMu.Unlock()
		})
	}
}

func (h *Hub) flushWaveforms() {
	if len(h.pendingWaveforms) == 0 {
		return
	}

	count := len(h.pendingWaveforms)
	var message string

	if count == 1 {
		message = "Waveform: " + h.pendingWaveforms[0]
	} else if count <= 3 {
		message = "Generated " + strconv.Itoa(count) + " waveforms"
	} else {
		message = "Generated " + strconv.Itoa(count) + " waveforms"
	}

	h.Publish(Event{
		Type:      EventWaveformBatch,
		Timestamp: time.Now().Unix(),
		Message:   message,
		Data:      map[string]any{"count": count},
	})

	h.pendingWaveforms = nil
}

func (h *Hub) ToJSON(evt Event) []byte {
	data, _ := json.Marshal(evt)
	return data
}
