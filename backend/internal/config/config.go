package config

import (
	"os"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Server   ServerConfig   `yaml:"server"`
	Database DatabaseConfig `yaml:"database"`
	Music    MusicConfig    `yaml:"music"`
	Indexer  IndexerConfig  `yaml:"indexer"`
}

type ServerConfig struct {
	Host string `yaml:"host"`
	Port string `yaml:"port"`
}

type DatabaseConfig struct {
	Path string `yaml:"path"`
}

type MusicDir struct {
	Path    string `yaml:"path"`
	Primary bool   `yaml:"primary"`
}

type MusicConfig struct {
	Directories []MusicDir `yaml:"directories"`
	Formats     []string   `yaml:"formats"`
}

type IndexerConfig struct {
	ScanOnStartup bool `yaml:"scan_on_startup"`
	WatchChanges  bool `yaml:"watch_changes"`
}

func Load(path string) (*Config, error) {
	cfg := &Config{
		Server: ServerConfig{
			Host: "0.0.0.0",
			Port: "8080",
		},
		Database: DatabaseConfig{
			Path: "./data/tunes.db",
		},
		Music: MusicConfig{
			Formats: []string{".mp3", ".flac", ".m4a", ".ogg", ".opus", ".wav"},
		},
		Indexer: IndexerConfig{
			ScanOnStartup: true,
			WatchChanges:  true,
		},
	}

	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return cfg, nil
		}
		return nil, err
	}

	if err := yaml.Unmarshal(data, cfg); err != nil {
		return nil, err
	}

	return cfg, nil
}

func (c *Config) PrimaryMusicDir() string {
	for _, dir := range c.Music.Directories {
		if dir.Primary {
			return dir.Path
		}
	}
	if len(c.Music.Directories) > 0 {
		return c.Music.Directories[0].Path
	}
	return ""
}
