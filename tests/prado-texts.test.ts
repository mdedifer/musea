import { describe, expect, it } from 'vitest'
import { prado } from './prado.ts'

// QT-09 in part (FR-13, AC-13.2): the texts are there. A person still checks a sample against the sources.
describe('texts of the Prado', () => {
  it('every artwork has a text for each of the four interests, and sources', () => {
    const missing = prado.museum.artworks.flatMap(({ id, description, stories, sources }) => [
      ...(description.trim() ? [] : [`${id} general`]),
      ...(['history', 'technique', 'curiosities'] as const).filter((interest) => !stories?.[interest].text.trim()).map((interest) => `${id} ${interest}`),
      ...(sources.length > 0 ? [] : [`${id} sources`]),
    ])
    expect(missing).toEqual([])
    expect(prado.museum.artworks).toHaveLength(70)
  })
})
