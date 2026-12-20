import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pickEnglishVoice, Speaker, splitSentences } from '../src/audio/speaker.ts'

const voice = (lang: string, localService = true, isDefault = false) =>
  ({ lang, localService, default: isDefault, name: lang }) as SpeechSynthesisVoice

describe('speaker', () => {
  let spoken: any[]
  let speaker: Speaker

  beforeEach(() => {
    spoken = []
    // Like a browser: cancel() ends the current utterance.
    const synth = { speak: (utterance: any) => spoken.push(utterance), cancel: () => spoken.at(-1)?.onend() }
    speaker = new Speaker(synth, (text) => ({ text }) as SpeechSynthesisUtterance)
    speaker.play('room:1', 'One. Two. Three.', voice('en-GB'))
  })

  const texts = () => spoken.map((utterance) => utterance.text)

  it('reads the sentences in order and stops at the end', () => {
    for (let i = 0; i < 3; i++) spoken.at(-1).onend()
    expect(texts()).toEqual(['One.', 'Two.', 'Three.'])
    expect(speaker.getState()).toEqual({ textId: null, status: 'idle' })
  })

  it('continues from the sentence where it paused', () => {
    spoken[0].onend()
    speaker.pause()
    expect(speaker.getState()).toEqual({ textId: 'room:1', status: 'paused' })
    expect(texts()).toEqual(['One.', 'Two.'])
    speaker.resume()
    expect(texts()).toEqual(['One.', 'Two.', 'Two.'])
  })

  it('stop forgets the text', () => {
    speaker.stop()
    speaker.resume()
    expect(texts()).toEqual(['One.'])
    expect(speaker.getState().status).toBe('idle')
  })

  it('a new text replaces the old one', () => {
    speaker.play('room:2', 'Other.', voice('en-GB'))
    expect(texts()).toEqual(['One.', 'Other.'])
    expect(speaker.getState().textId).toBe('room:2')
  })

  it('tells when the voice fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    spoken[0].onerror({ error: 'synthesis-failed' })
    expect(speaker.getState().status).toBe('failed')
  })
})

describe('voice', () => {
  it('splits a text into sentences', () => {
    expect(splitSentences('He painted 3.5 m of canvas. Look left!\nThen right.')).toEqual([
      'He painted 3.5 m of canvas.', 'Look left!', 'Then right.',
    ])
  })

  it('prefers the default English voice of the device', () => {
    const best = voice('en-US', true, true)
    expect(pickEnglishVoice([voice('es-ES', true, true), voice('en-GB', false), voice('en-AU'), best])).toBe(best)
  })

  it('does not use an online voice', () => {
    expect(pickEnglishVoice([voice('en-GB', false, true)])).toBeUndefined()
  })

  it('accepts the Android format and gives nothing without English', () => {
    expect(pickEnglishVoice([voice('en_US')])?.lang).toBe('en_US')
    expect(pickEnglishVoice([voice('es-ES')])).toBeUndefined()
  })
})
