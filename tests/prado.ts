import { readFileSync } from 'node:fs'
import { Guide } from '../src/catalog/guide.ts'
import { museumSchema } from '../src/catalog/schema.ts'

/** The museum of the first release, as the browser receives it: the file that `npm run catalog` exports. */
export const prado = new Guide(museumSchema.parse(JSON.parse(readFileSync('public/museums/prado/museum.json', 'utf8'))))
