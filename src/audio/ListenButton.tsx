import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../ui/Icon.tsx'
import { ClipPlayer } from './clipPlayer.ts'
import { pickEnglishVoice, Speaker, type SpeakerState } from './speaker.ts'

const synth = 'speechSynthesis' in window ? window.speechSynthesis : undefined
const speaker = synth && new Speaker(synth, (text) => new SpeechSynthesisUtterance(text))
const clips = new ClipPlayer((url) => new Audio(url))

// A voice does not stop by itself when the page closes.
window.addEventListener('pagehide', () => {
  speaker?.stop()
  clips.stop()
})

interface Props {
  textId: string
  text: string
  /** The recording of this text, if the museum has one. */
  clip?: { url: string; seconds: number }
}

/**
 * Reads a text aloud: the recording, or the voice of the device when there is none or it does not load.
 * Shows nothing when the device has no English voice either: the text is on the screen.
 */
export function ListenButton({ textId, text, clip }: Props) {
  const voice = useEnglishVoice()
  const [brokenUrl, setBrokenUrl] = useState<string>()
  // The visitor already asked to listen, so the voice starts without a second tap.
  const readInstead = (speaker: Speaker, voice: SpeechSynthesisVoice, url: string) => {
    setBrokenUrl(url)
    speaker.play(textId, text, voice)
  }
  if (clip && clip.url !== brokenUrl) {
    return (
      <Player key={clip.url} source={clips} textId={textId} seconds={clip.seconds} onPlay={() => clips.play(textId, clip.url)}
        onFail={speaker && voice ? () => readInstead(speaker, voice, clip.url) : undefined} />
    )
  }
  if (!speaker || !voice) return null
  return <Player key="voice" source={speaker} textId={textId} onPlay={() => speaker.play(textId, text, voice)} />
}

interface PlayerProps {
  source: {
    subscribe: (listener: () => void) => () => void
    getState: () => SpeakerState
    pause: () => void
    resume: () => void
    stop: () => void
  }
  textId: string
  seconds?: number
  onPlay: () => void
  onFail?: () => void
}

function Player({ source, textId, seconds, onPlay, onFail }: PlayerProps) {
  const state = useSyncExternalStore(source.subscribe, source.getState)
  const status = state.textId === textId ? state.status : 'idle'

  useEffect(() => () => source.stop(), [source, textId])
  useEffect(() => {
    if (status === 'failed') onFail?.()
  }, [status, onFail])

  // One button changes its action, so the keyboard focus stays on it.
  const [icon, label, act] =
    status === 'playing'
      ? (['pause', 'Pause', () => source.pause()] as const)
      : status === 'paused'
        ? (['play', 'Continue', () => source.resume()] as const)
        : (['play', 'Listen', onPlay] as const)

  return (
    <div className="listen">
      <button type="button" className="button" onClick={act}>
        <Icon name={icon} /> {label}
        {status === 'idle' && seconds && <small>{clockText(seconds)}</small>}
      </button>
      {(status === 'playing' || status === 'paused') && (
        <button type="button" className="button" onClick={() => source.stop()}>
          <Icon name="stop" /> Stop
        </button>
      )}
      {status === 'failed' && <p role="status">The voice stopped. Try again, or read the text below.</p>}
    </div>
  )
}

/** 95 seconds: "1:35". */
function clockText(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Browsers load the voices late, so the first list can be empty. */
function useEnglishVoice(): SpeechSynthesisVoice | undefined {
  const [voice, setVoice] = useState(() => synth && pickEnglishVoice(synth.getVoices()))
  useEffect(() => {
    if (!synth) return
    const update = () => setVoice(pickEnglishVoice(synth.getVoices()))
    update()
    // Some versions of Safari have the voices but not the event.
    synth.addEventListener?.('voiceschanged', update)
    return () => synth.removeEventListener?.('voiceschanged', update)
  }, [])
  return voice
}
