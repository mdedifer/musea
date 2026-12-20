import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JsonCatalogRepository } from '../src/catalog/repository.ts'

// The exported files of the catalogue, as the browser gets them.
const serve = (path: string) => new Response(readFileSync(`public${path}`, 'utf8'))

describe('catalogue repository', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists the available museums and opens a hidden one by its address', async () => {
    vi.stubGlobal('fetch', vi.fn(async (path: string) => serve(path)))
    const catalog = new JsonCatalogRepository()
    expect((await catalog.listMuseums()).map(({ id }) => id)).not.toContain('demo')
    expect((await catalog.getMuseum('demo'))?.rooms).toHaveLength(2)
    expect(await catalog.getMuseum('nowhere')).toBeNull()
  })

  it('reads the index once, but tries again after a failure', async () => {
    const fetch = vi.fn(async (path: string) => serve(path))
    fetch.mockRejectedValueOnce(new TypeError('offline'))
    vi.stubGlobal('fetch', fetch)
    const catalog = new JsonCatalogRepository()
    await expect(catalog.listMuseums()).rejects.toThrow('offline')
    await catalog.listMuseums()
    await catalog.listMuseums()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
