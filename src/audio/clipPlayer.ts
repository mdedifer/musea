import type { SpeakerState } from './speaker.ts'

type AudioElement = Pick<HTMLAudioElement, 'play' | 'pause' | 'src' | 'currentTime' | 'onended' | 'onerror'>

const idle: SpeakerState = { textId: null, status: 'idle' }

/** Plays one recorded text at a time. It has the same states as the voice of the browser. */
export class ClipPlayer {
  private state = idle
  private audio: AudioElement | undefined
  private readonly listeners = new Set<() => void>()
  private readonly createAudio: (url: string) => AudioElement

  constructor(createAudio: (url: string) => AudioElement) {
    this.createAudio = createAudio
  }

  getState = (): SpeakerState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  play(textId: string, url: string): void {
    this.silence()
    const audio = this.createAudio(url)
    audio.onended = () => this.stop()
    audio.onerror = () => this.fail(audio, 'the file did not load')
    this.audio = audio
    this.update({ textId, status: 'playing' })
    this.start(audio)
  }

  pause(): void {
    if (this.state.status !== 'playing') return
    this.audio?.pause()
    this.update({ ...this.state, status: 'paused' })
  }

  resume(): void {
    if (this.state.status !== 'paused' || !this.audio) return
    this.update({ ...this.state, status: 'playing' })
    this.start(this.audio)
  }

  stop(): void {
    this.silence()
    this.update(idle)
  }

  private start(audio: AudioElement): void {
    audio.play().catch((error: unknown) => {
      // A pause before the first sound also rejects. It is not a failure.
      if (this.state.status === 'playing') this.fail(audio, error)
    })
  }

  private fail(audio: AudioElement, reason: unknown): void {
    if (this.audio !== audio) return
    console.error('The recording stopped', reason)
    this.silence()
    this.update({ ...this.state, status: 'failed' })
  }

  // The element goes first, so its late events do not count.
  private silence(): void {
    const audio = this.audio
    this.audio = undefined
    audio?.pause()
  }

  private update(state: SpeakerState): void {
    this.state = state
    for (const listener of this.listeners) listener()
  }
}
