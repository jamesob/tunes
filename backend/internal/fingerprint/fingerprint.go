package fingerprint

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"os/exec"
)

type FpcalcResult struct {
	Duration    float64 `json:"duration"`
	Fingerprint string  `json:"fingerprint"`
}

// GenerateAudioFingerprint uses chromaprint's fpcalc to generate an audio fingerprint.
// This fingerprint is based on the actual audio content, ignoring metadata and silence.
func GenerateAudioFingerprint(filePath string) (string, error) {
	cmd := exec.Command("fpcalc", "-json", filePath)
	output, err := cmd.Output()
	if err != nil {
		return "", err
	}

	var result FpcalcResult
	if err := json.Unmarshal(output, &result); err != nil {
		return "", err
	}

	return result.Fingerprint, nil
}

// GenerateFileHash computes SHA256 hash of the file.
// This detects exact byte-for-byte duplicates.
func GenerateFileHash(filePath string) (string, error) {
	f, err := os.Open(filePath)
	if err != nil {
		return "", err
	}
	defer f.Close()

	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}

	return hex.EncodeToString(h.Sum(nil)), nil
}

// IsAvailable checks if fpcalc (chromaprint) is available
func IsAvailable() bool {
	cmd := exec.Command("fpcalc", "-version")
	err := cmd.Run()
	return err == nil
}

// Result contains both hash types for a file
type Result struct {
	FileHash         string
	AudioFingerprint string
}

// Generate computes both file hash and audio fingerprint
func Generate(filePath string) (*Result, error) {
	result := &Result{}

	// Always compute file hash (fast, no external deps)
	hash, err := GenerateFileHash(filePath)
	if err != nil {
		return nil, err
	}
	result.FileHash = hash

	// Try to compute audio fingerprint if fpcalc is available
	if IsAvailable() {
		fp, err := GenerateAudioFingerprint(filePath)
		if err == nil {
			result.AudioFingerprint = fp
		}
		// Ignore fingerprint errors - file hash is sufficient fallback
	}

	return result, nil
}
