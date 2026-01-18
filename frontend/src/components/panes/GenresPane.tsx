import { useState } from 'react'
import { ChevronRight, ChevronDown, Music } from 'lucide-react'
import { useGenres } from '../../api/hooks'
import { api } from '../../api/client'
import { TrackList } from '../tracks/TrackList'
import { PaneTitleBar } from './PaneTitleBar'
import type { Track } from '../../types/api'

interface GenresPaneProps {
  paneId: string
}

export function GenresPane({ paneId }: GenresPaneProps) {
  const { data, isLoading } = useGenres()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [genreTracks, setGenreTracks] = useState<Track[]>([])
  const [loadingTracks, setLoadingTracks] = useState(false)

  const handleToggle = async (genre: string) => {
    if (expanded === genre) {
      setExpanded(null)
      setGenreTracks([])
    } else {
      setExpanded(genre)
      setLoadingTracks(true)
      try {
        const res = await api.getGenreTracks(genre)
        setGenreTracks(res.tracks || [])
      } finally {
        setLoadingTracks(false)
      }
    }
  }

  return (
    <div className="flex flex-col h-full border rounded bg-background">
      <PaneTitleBar
        paneId={paneId}
        title="Genres"
        icon={<Music className="w-4 h-4 text-muted-foreground" />}
      >
        <span className="text-xs text-muted-foreground">
          {data?.genres.length || 0} genres
        </span>
      </PaneTitleBar>

      <div className="flex-1 overflow-auto scrollbar-thin">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            Loading...
          </div>
        ) : data?.genres.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            No genres found
          </div>
        ) : (
          <div className="py-1">
            {data?.genres.map((genre) => (
              <div key={genre.name}>
                <div
                  className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted cursor-pointer"
                  onClick={() => handleToggle(genre.name)}
                >
                  {expanded === genre.name ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                  )}
                  <span className="text-sm truncate">{genre.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {genre.track_count}
                  </span>
                </div>

                {expanded === genre.name && (
                  <div className="pl-4 border-l ml-5 my-1">
                    {loadingTracks ? (
                      <div className="py-4 text-center text-muted-foreground text-xs">
                        Loading...
                      </div>
                    ) : (
                      <TrackList tracks={genreTracks} paneId={paneId} />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
