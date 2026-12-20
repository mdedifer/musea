import { describe, expect, it, vi } from 'vitest'
import { ClipPlayer } from '../src/audio/clipPlayer.ts'

function setUp(play = () => Promise.resolve()) {
  const created: { url: string; play: () => Promise<void>; pause: () => void; onended?: () => void; onerror?: () => void }[] = []
  const player = new ClipPlayer((url) => {
    const audio = { url, play: vi.fn(play), pause: vi.fn() }
    created.push(audio)
    return audio as never
  })
  return { player, created }
}

describe('recorded texts', () => {
  it('play, pause, continue and end', () => {
    const { player, created } = setUp()
    player.play('work:1', '/a.mp3')
    expect(player.getState()).toEqual({ textId: 'work:1', status: 'playing' })
    player.pause()
    expect(player.getState().status).toBe('paused')
    player.resume()
    expect(created).toHaveLength(1)
    expect(created[0].play).toHaveBeenCalledTimes(2)
    created[0].onended!()
    expect(player.getState()).toEqual({ textId: null, status: 'idle' })
  })

  it('play one at a time, and the late events of the old one do not count', () => {
    const { player, created } = setUp()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    player.play('work:1', '/a.mp3')
    player.play('work:2', '/b.mp3')
    expect(created[0].pause).toHaveBeenCalled()
    created[0].onerror!()
    expect(player.getState()).toEqual({ textId: 'work:2', status: 'playing' })
  })

  it('say when they fail', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { player } = setUp(() => Promise.reject(new Error('no file')))
    player.play('work:1', '/a.mp3')
    await vi.waitFor(() => expect(player.getState()).toEqual({ textId: 'work:1', status: 'failed' }))
    expect(error).toHaveBeenCalled()
  })

  it('a pause before the first sound is not a failure', async () => {
    const { player } = setUp(() => Promise.reject(new Error('interrupted')))
    player.play('work:1', '/a.mp3')
    player.pause()
    await Promise.resolve()
    await Promise.resolve()
    expect(player.getState().status).toBe('paused')
  })
})
