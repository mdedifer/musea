import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Guide } from '../src/catalog/guide.ts'
import { museumIndexSchema, museumSchema } from '../src/catalog/schema.ts'

/**
 * The file of the picture that the welcome of each available museum shows to a new visitor, from the exported catalogue.
 * The build gives it to the code, so the code holds nothing of one museum and the picture starts with it.
 */
export function firstCovers(folder = 'public/museums'): Record<string, string> {
  const index = join(folder, 'index.json')
  // `npm run catalog` exports it; without it there is nothing to preload.
  if (!existsSync(index)) return {}
  const museums = museumIndexSchema.parse(JSON.parse(readFileSync(index, 'utf8'))).filter(({ status }) => status === 'available')
  return Object.fromEntries(
    museums.map(({ id }) => {
      const guide = new Guide(museumSchema.parse(JSON.parse(readFileSync(join(folder, id, 'museum.json'), 'utf8'))))
      return [id, guide.coverFor('general').image.file]
    }),
  )
}
