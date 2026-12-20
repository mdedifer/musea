import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../ui/Icon.tsx'
import { pickEnglishVoice, Speaker } from './speaker.ts'

const synth = 'speechSynthesis' in window ? window.speechSynthesis : undefined
const speaker = synth && new Speaker(synth, (text) => new SpeechSynthesisUtterance(text))

// A voice does not stop by itself when the page closes.
window.addEventListener('pagehide', () => speaker?.stop())

/** Reads a text aloud. Shows nothing when the device has no English voice: the text is on the screen. */
export function ListenButton({ textId, text }: { textId: string; text: string }) {
  const voice = useEnglishVoice()
  if (!speaker || !voice) return null
  return <Player speaker={speaker} voice={voice} textId={textId} text={text} />
}

function Player(props: { speaker: Speaker; voice: SpeechSynthesisVoice; textId: string; text: string }) {
  const { speaker, voice, textId, text } = props
  const state = useSyncExternalStore(speaker.subscribe, speaker.getState)
  const status = state.textId === textId ? state.status : 'idle'

  useEffect(() => () => speaker.stop(), [speaker, textId])

  // One button changes its action, so the keyboard focus stays on it.
  const [icon, label, act] =
    status === 'playing'
      ? (['pause', 'Pause', () => speaker.pause()] as const)
      : status === 'paused'
        ? (['play', 'Continue', () => speaker.resume()] as const)
        : (['play', 'Listen', () => speaker.play(textId, text, voice)] as const)

  return (
    <div className="listen">
      <button type="button" className="button" onClick={act}>
        <Icon name={icon} /> {label}
      </button>
      {(status === 'playing' || status === 'paused') && (
        <button type="button" className="button" onClick={() => speaker.stop()}>
          <Icon name="stop" /> Stop
        </button>
      )}
      {status === 'failed' && <p role="status">The voice stopped. Try again, or read the text below.</p>}
    </div>
  )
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
