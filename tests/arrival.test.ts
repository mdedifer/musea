import { afterEach, describe, expect, it, vi } from 'vitest'

/** Opens the app like a browser does. The module reads the address once, when it loads. */
async function open(pathname: string, type: NavigationTimingType = 'navigate') {
  vi.resetModules()
  vi.stubGlobal('window', { location: { pathname } })
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as unknown as PerformanceEntry])
  return (await import('../src/visit/arrival.ts')).takeArrival
}

describe('arrival from a QR code', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('counts once for the room in the address', async () => {
    const takeArrival = await open('/demo/room/1')
    expect(takeArrival('/demo/room/1')).toBe(true)
    expect(takeArrival('/demo/room/1')).toBe(false)
  })

  it('accepts a slash at the end', async () => {
    expect((await open('/demo/room/1/'))('/demo/room/1')).toBe(true)
  })

  it('does not count for a room that the visitor opens later', async () => {
    expect((await open('/demo'))('/demo/room/1')).toBe(false)
  })

  it('counts a room reached with the scanner of the guide, once', async () => {
    const takeArrival = await open('/demo')
    const { arrivedAt } = await import('../src/visit/arrival.ts')
    arrivedAt('/demo/room/1?from=qr#top')
    expect(takeArrival('/demo/room/2')).toBe(false)
    expect(takeArrival('/demo/room/1')).toBe(true)
    expect(takeArrival('/demo/room/1')).toBe(false)
  })

  it.each(['reload', 'back_forward'] as const)('does not count a %s', async (type) => {
    expect((await open('/demo/room/1', type))('/demo/room/1')).toBe(false)
  })
})
