import { create } from 'zustand'
import type { Track } from '../types/api'
import { api } from '../api/client'

type OnEndedCallback = () => void

interface PlayerState {
  currentTrack: Track | null
  isPlaying: boolean
  progress: number
  duration: number
  volume: number
  audio: HTMLAudioElement | null
  onEnded: OnEndedCallback | null

  play: (track: Track) => void
  pause: () => void
  resume: () => void
  toggle: () => void
  seek: (time: number) => void
  setVolume: (volume: number) => void
  setProgress: (progress: number) => void
  setDuration: (duration: number) => void
  setOnEnded: (callback: OnEndedCallback) => void
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  isPlaying: false,
  progress: 0,
  duration: 0,
  volume: 1,
  audio: null,
  onEnded: null,

  play: (track) => {
    const { audio: existingAudio, volume, onEnded } = get()
    if (existingAudio) {
      existingAudio.pause()
    }

    const audio = new Audio(api.getStreamUrl(track.id))
    audio.volume = volume

    audio.addEventListener('loadedmetadata', () => {
      set({ duration: audio.duration })
    })

    audio.addEventListener('timeupdate', () => {
      set({ progress: audio.currentTime })
    })

    audio.addEventListener('ended', () => {
      if (onEnded) {
        onEnded()
      } else {
        set({ isPlaying: false, progress: 0 })
      }
    })

    audio.play()
    set({ currentTrack: track, audio, isPlaying: true, progress: 0 })
  },

  pause: () => {
    const { audio } = get()
    if (audio) {
      audio.pause()
      set({ isPlaying: false })
    }
  },

  resume: () => {
    const { audio } = get()
    if (audio) {
      audio.play()
      set({ isPlaying: true })
    }
  },

  toggle: () => {
    const { isPlaying } = get()
    if (isPlaying) {
      get().pause()
    } else {
      get().resume()
    }
  },

  seek: (time) => {
    const { audio } = get()
    if (audio) {
      audio.currentTime = time
      set({ progress: time })
    }
  },

  setVolume: (volume) => {
    const { audio } = get()
    if (audio) {
      audio.volume = volume
    }
    set({ volume })
  },

  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  setOnEnded: (callback) => set({ onEnded: callback }),
}))
