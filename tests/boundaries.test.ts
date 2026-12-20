import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// QT-06 (NFR-06): the screens read the catalogue only through CatalogRepository.
// AC-11.2 (FR-11): the code holds nothing of one museum.
const repository = join('src', 'catalog', 'repository.ts')
const reads = /\bfetch\(|XMLHttpRequest|['"`]\/museums|museum\.json|index\.json/

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

describe('catalogue boundary', () => {
  it('only the repository reads catalogue files', () => {
    const readers = sourceFiles('src').filter((file) => reads.test(readFileSync(file, 'utf8')))
    expect(readers).toEqual([repository])
  })
})

describe('code for any museum', () => {
  it('has no name, colour, room or collection of the Prado', () => {
    const museum = JSON.parse(readFileSync('data/prado/museum.json', 'utf8'))
    const collections = JSON.parse(readFileSync('data/prado/collections.json', 'utf8')) as { name: string; color: string }[]
    const words = [museum.id, museum.name, museum.city, museum.accentColor, museum.entranceRoomId]
      .concat(collections.flatMap(({ name, color }) => [name, color]))
      .map((word: string) => word.toLowerCase())
    const found = sourceFiles('src').flatMap((file) => {
      const text = readFileSync(file, 'utf8').toLowerCase()
      return words.filter((word) => text.includes(word)).map((word) => `${file}: ${word}`)
    })
    expect(found).toEqual([])
  })
})
