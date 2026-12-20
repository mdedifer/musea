import { describe, expect, it } from 'vitest'
import { Guide } from '../src/catalog/guide.ts'
import type { AudioClip, Museum } from '../src/catalog/schema.ts'

const clip = (ownerType: AudioClip['ownerType'], interest: AudioClip['interest']): AudioClip => ({
  ownerType, ownerId: '1', interest, file: `${ownerType}-${interest}.mp3`, seconds: 60,
})
const room = (id: string) => ({ id, floorId: '0', kind: 'passage', polygon: [[0, 0], [1, 0], [1, 1]] })
const guide = new Guide({
  floors: [],
  collections: [],
  artists: [],
  artworks: [],
  rooms: [room('1'), room('2'), room('3')],
  connections: [
    { from: '1', to: '2', kind: 'lift' },
    { from: '2', to: '1', kind: 'stairs' },
    { from: '2', to: '3', kind: 'door' },
  ],
  audio: [clip('room', 'general'), clip('artwork', 'general'), clip('artwork', 'history')],
} as unknown as Museum)

describe('ways to other floors', () => {
  it('names the stairs and also the lift', () => {
    expect(guide.waysUpFrom('1')).toEqual(['stairs', 'lift'])
    expect(guide.waysUpFrom('3')).toEqual([])
  })
})

describe('recording of a text', () => {
  it('is the one of the interest, or none: another one would not match the text', () => {
    expect(guide.clipOf('artwork', '1', 'history')?.file).toBe('artwork-history.mp3')
    expect(guide.clipOf('artwork', '1', 'technique')).toBeUndefined()
  })

  it('is the same for every interest in a room', () => {
    expect(guide.clipOf('room', '1', 'history')?.file).toBe('room-general.mp3')
  })
})
