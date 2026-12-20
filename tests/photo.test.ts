import { describe, expect, it, vi } from 'vitest'
import type { Texture } from 'three'
import { openPhoto, type LoadTexture } from '../src/room/photo.ts'

function setUp() {
  const texture = { dispose: vi.fn() }
  const load = vi.fn<LoadTexture>(() => texture as unknown as Texture)
  const onReady = vi.fn()
  return { texture, load, onReady }
}

describe('photo of a room', () => {
  it('frees its memory when it closes', () => {
    const { texture, load, onReady } = setUp()
    const close = openPhoto(load, '/a.jpg', onReady)
    load.mock.calls[0][1](texture as unknown as Texture)
    expect(onReady).toHaveBeenCalledWith(texture)
    expect(texture.dispose).not.toHaveBeenCalled()
    close()
    expect(texture.dispose).toHaveBeenCalled()
  })

  it('does not appear, and is free, when it arrives after the visitor left', () => {
    const { texture, load, onReady } = setUp()
    openPhoto(load, '/a.jpg', onReady)()
    texture.dispose.mockClear()
    load.mock.calls[0][1](texture as unknown as Texture)
    expect(onReady).not.toHaveBeenCalled()
    expect(texture.dispose).toHaveBeenCalled()
  })

  it('loads again after it failed', () => {
    const { load, onReady } = setUp()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const close = openPhoto(load, '/a.jpg', onReady)
    load.mock.calls[0][2](new Error('no network'))
    expect(warn).toHaveBeenCalled()
    close()
    openPhoto(load, '/a.jpg', onReady)
    expect(load).toHaveBeenCalledTimes(2)
  })
})
