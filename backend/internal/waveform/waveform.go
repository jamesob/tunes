package waveform

import (
	"encoding/json"
	"math"
	"os/exec"
	"strconv"
	"strings"
)

const (
	// Number of bars in the waveform (higher = finer resolution)
	BarCount = 500
	// Sample rate for analysis (lower = faster, less accurate)
	AnalysisSampleRate = 8000
)

// Generate creates waveform data from an audio file using ffmpeg.
// Returns a JSON string of normalized amplitude values (0.0-1.0).
func Generate(filePath string) (string, error) {
	// Use ffmpeg to extract raw audio samples
	// -i: input file
	// -ac 1: convert to mono
	// -ar: sample rate
	// -f s16le: signed 16-bit little-endian PCM
	// -: output to stdout
	cmd := exec.Command("ffmpeg",
		"-i", filePath,
		"-ac", "1",
		"-ar", strconv.Itoa(AnalysisSampleRate),
		"-f", "s16le",
		"-v", "quiet",
		"-",
	)

	output, err := cmd.Output()
	if err != nil {
		return "", err
	}

	// Convert bytes to samples (16-bit signed)
	samples := make([]float64, len(output)/2)
	for i := 0; i < len(output)-1; i += 2 {
		sample := int16(output[i]) | int16(output[i+1])<<8
		samples[i/2] = float64(sample) / 32768.0
	}

	if len(samples) == 0 {
		return "[]", nil
	}

	// Calculate RMS amplitude for each bar
	samplesPerBar := len(samples) / BarCount
	if samplesPerBar < 1 {
		samplesPerBar = 1
	}

	bars := make([]float64, BarCount)
	maxAmplitude := 0.0

	for i := 0; i < BarCount; i++ {
		start := i * samplesPerBar
		end := start + samplesPerBar
		if end > len(samples) {
			end = len(samples)
		}
		if start >= len(samples) {
			break
		}

		// Calculate RMS (root mean square) for this segment
		var sumSquares float64
		for j := start; j < end; j++ {
			sumSquares += samples[j] * samples[j]
		}
		rms := math.Sqrt(sumSquares / float64(end-start))
		bars[i] = rms

		if rms > maxAmplitude {
			maxAmplitude = rms
		}
	}

	// Normalize to 0.0-1.0 range
	if maxAmplitude > 0 {
		for i := range bars {
			bars[i] = bars[i] / maxAmplitude
			// Apply slight curve for better visual representation
			bars[i] = math.Pow(bars[i], 0.7)
			// Ensure minimum visibility
			if bars[i] < 0.05 {
				bars[i] = 0.05
			}
		}
	}

	// Convert to JSON
	jsonData, err := json.Marshal(bars)
	if err != nil {
		return "", err
	}

	return string(jsonData), nil
}

// IsAvailable checks if ffmpeg is available
func IsAvailable() bool {
	cmd := exec.Command("ffmpeg", "-version")
	err := cmd.Run()
	return err == nil
}

// Parse converts a JSON waveform string to a slice of floats
func Parse(waveformJSON string) ([]float64, error) {
	if waveformJSON == "" {
		return nil, nil
	}
	var bars []float64
	err := json.Unmarshal([]byte(waveformJSON), &bars)
	return bars, err
}

// GenerateSimple creates a simple waveform without ffmpeg (fallback)
// This just returns a flat line
func GenerateSimple() string {
	bars := make([]float64, BarCount)
	for i := range bars {
		bars[i] = 0.3
	}
	jsonData, _ := json.Marshal(bars)
	return string(jsonData)
}

// GetDuration returns the duration of an audio file in milliseconds using ffprobe
func GetDuration(filePath string) (int64, error) {
	cmd := exec.Command("ffprobe",
		"-v", "quiet",
		"-show_entries", "format=duration",
		"-of", "default=noprint_wrappers=1:nokey=1",
		filePath,
	)

	output, err := cmd.Output()
	if err != nil {
		return 0, err
	}

	durationStr := strings.TrimSpace(string(output))
	duration, err := strconv.ParseFloat(durationStr, 64)
	if err != nil {
		return 0, err
	}

	return int64(duration * 1000), nil
}
