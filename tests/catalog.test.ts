import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildCatalog } from '../scripts/build-catalog.ts'

// The demo museum is fictional. These tests prove that a new museum needs data only, not code.
describe('build catalogue', () => {
  let dir: string
  let data: string
  let out: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'musea-'))
    data = join(dir, 'data')
    out = join(dir, 'out')
    cpSync('data/demo', join(data, 'demo'), { recursive: true })
    cpSync('public/museums/demo/images', join(out, 'demo', 'images'), { recursive: true })
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  function change(file: string, edit: (rows: any[]) => void) {
    const path = join(data, 'demo', `${file}.json`)
    const rows = JSON.parse(readFileSync(path, 'utf8'))
    edit(rows)
    writeFileSync(path, JSON.stringify(rows))
  }

  it('exports a museum package that the code does not know', () => {
    expect(buildCatalog(data, out).map((museum) => museum.id)).toEqual(['demo'])
    const exported = JSON.parse(readFileSync(join(out, 'demo', 'museum.json'), 'utf8'))
    expect(exported.rooms).toHaveLength(2)
    expect(exported.artworks[0].roomId).toBe('1')
    expect(exported.artworks[0].stories.technique).toEqual({ text: 'A fictional technique text.', priority: 2 })
    expect(exported.artworks[1].stories).toBeNull()
    expect(exported.rooms[0].collectionId).toBe('fiction')
    expect(exported.audio).toEqual([])
  })

  it('rejects an artwork in a room that does not exist', () => {
    change('artworks', (rows) => (rows[0].roomId = '99'))
    expect(() => buildCatalog(data, out)).toThrow(/artwork DEMO-1 \/ 99: FOREIGN KEY/)
  })

  it('rejects a room without a way in', () => {
    change('connections', (rows) => rows.pop())
    expect(() => buildCatalog(data, out)).toThrow(/room 2 cannot be reached/)
  })

  it('rejects a gallery without text', () => {
    change('rooms', (rows) => (rows[1].intro = '  '))
    expect(() => buildCatalog(data, out)).toThrow(/Museum "demo":[^]*gallery 2 has no intro/)
  })

  it('rejects a gallery without artworks', () => {
    change('artworks', (rows) => rows.splice(1))
    expect(() => buildCatalog(data, out)).toThrow(/Museum "demo":[^]*gallery 2 has no artworks/)
  })

  it('rejects a room in a collection that does not exist', () => {
    change('rooms', (rows) => (rows[0].collectionId = 'missing'))
    expect(() => buildCatalog(data, out)).toThrow(/room 1 \/ 0: FOREIGN KEY/)
  })

  it('rejects audio without its file or its owner', () => {
    const clip = { ownerType: 'artwork', ownerId: 'DEMO-9', interest: 'general', file: 'none.mp3', seconds: 3 }
    writeFileSync(join(data, 'demo', 'audio.json'), JSON.stringify([clip]))
    expect(() => buildCatalog(data, out)).toThrow(/unknown artwork DEMO-9[^]*no audio file none.mp3/)
  })

  it('rejects an artwork without its image file', () => {
    change('artworks', (rows) => (rows[0].image.file = 'missing.svg'))
    expect(() => buildCatalog(data, out)).toThrow(/no image file missing.svg/)
  })

  it('rejects an artwork without its small image', () => {
    rmSync(join(out, 'demo', 'images', 'small'), { recursive: true })
    expect(() => buildCatalog(data, out)).toThrow(/no image file small\/demo.svg/)
  })
})
