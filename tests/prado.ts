import { readFileSync } from 'node:fs'
import { Guide } from '../src/catalog/guide.ts'
import { museumSchema } from '../src/catalog/schema.ts'

const read = (file: string) => JSON.parse(readFileSync(`data/prado/${file}.json`, 'utf8'))
const lists = ['floors', 'collections', 'rooms', 'connections', 'artists', 'artworks']

/** The museum of the first release, from its package. */
export const prado = new Guide(
  museumSchema.parse({ ...read('museum'), ...Object.fromEntries(lists.map((file) => [file, read(file)])) }),
)
