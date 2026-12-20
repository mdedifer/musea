export interface SpeakerState {
  /** Which text is loaded, e.g. "room:12". */
  textId: string | null
  status: 'idle' | 'playing' | 'paused' | 'failed'
}

type Synth = Pick<SpeechSynthesis, 'speak' | 'cancel'>

const idle: SpeakerState = { textId: null, status: 'idle' }

/**
 * Reads one text at a time with the voice of the browser, sentence by sentence.
 * Pause cancels and remembers the sentence, because the native pause does not work on Android
 * and Chrome cuts long texts.
 */
export class Speaker {
  private state = idle
  private sentences: string[] = []
  private position = 0
  private voice: SpeechSynthesisVoice | undefined
  /** Also keeps a reference: Chrome can drop the end event of a collected utterance. */
  private utterance: SpeechSynthesisUtterance | undefined
  private readonly listeners = new Set<() => void>()
  private readonly synth: Synth
  private readonly createUtterance: (text: string) => SpeechSynthesisUtterance

  constructor(synth: Synth, createUtterance: (text: string) => SpeechSynthesisUtterance) {
    this.synth = synth
    this.createUtterance = createUtterance
  }

  getState = (): SpeakerState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  play(textId: string, text: string, voice: SpeechSynthesisVoice): void {
    this.silence()
    this.sentences = splitSentences(text)
    this.position = 0
    this.voice = voice
    this.update({ textId, status: 'playing' })
    this.speakNext()
  }

  pause(): void {
    if (this.state.status !== 'playing') return
    this.silence()
    this.update({ ...this.state, status: 'paused' })
  }

  resume(): void {
    if (this.state.status !== 'paused') return
    this.update({ ...this.state, status: 'playing' })
    this.speakNext()
  }

  stop(): void {
    this.silence()
    this.update(idle)
  }

  private speakNext(): void {
    const sentence = this.sentences[this.position]
    if (!sentence) return this.stop()
    const utterance = this.createUtterance(sentence)
    utterance.voice = this.voice!
    utterance.lang = this.voice!.lang
    utterance.onend = () => {
      if (this.utterance !== utterance) return
      this.position += 1
      this.speakNext()
    }
    utterance.onerror = (event) => {
      if (this.utterance !== utterance) return
      console.error('The voice stopped', event.error)
      this.utterance = undefined
      this.update({ ...this.state, status: 'failed' })
    }
    this.utterance = utterance
    this.synth.speak(utterance)
  }

  // The utterance goes first: cancel() fires its events, and they must not count.
  private silence(): void {
    this.utterance = undefined
    this.synth.cancel()
  }

  private update(state: SpeakerState): void {
    this.state = state
    for (const listener of this.listeners) listener()
  }
}

export function splitSentences(text: string): string[] {
  const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)
  return Array.from(segments, ({ segment }) => segment.trim()).filter(Boolean)
}

/** An English voice of the device, if there is one. An online voice would send the text to a third party. */
export function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((voice) => voice.localService && /^en([-_]|$)/i.test(voice.lang))
  return english.find((voice) => voice.default) ?? english[0]
}
