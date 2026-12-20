import { expect, it } from 'vitest'
import { FIRST_COVER } from '../src/preloadCover.ts'
import { prado } from './prado.ts'

it('preloads the cover that the welcome shows to a new visitor', () => {
  expect(FIRST_COVER).toBe(`/museums/${prado.museum.id}/images/${prado.coverFor('general').image.file}`)
})
