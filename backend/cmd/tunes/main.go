package main

import (
	"log"
	"net/http"
	"os"

	"tunes/internal/api"
	"tunes/internal/config"
	"tunes/internal/db"
	"tunes/internal/events"
	"tunes/internal/indexer"
)

func main() {
	configPath := "config.yaml"
	if len(os.Args) > 1 {
		configPath = os.Args[1]
	}

	cfg, err := config.Load(configPath)
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	database, err := db.Open(cfg.Database.Path)
	if err != nil {
		log.Fatalf("failed to open database: %v", err)
	}
	defer database.Close()

	if err := db.Migrate(database); err != nil {
		log.Fatalf("failed to run migrations: %v", err)
	}

	eventHub := events.NewHub()

	if cfg.Indexer.ScanOnStartup {
		log.Println("scanning music directories...")
		scanner := indexer.NewScanner(database, cfg, eventHub)
		if err := scanner.ScanAll(); err != nil {
			log.Printf("scan error: %v", err)
		}
		log.Println("scan complete")
	}

	router := api.NewRouter(database, cfg, eventHub)

	addr := cfg.Server.Host + ":" + cfg.Server.Port
	log.Printf("starting server on %s", addr)
	if err := http.ListenAndServe(addr, router); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
