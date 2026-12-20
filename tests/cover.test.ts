import { describe, expect, it } from 'vitest'
import { firstCovers } from '../scripts/first-covers.ts'
import { coverToPreload } from '../src/preloadCover.ts'
import { prado } from './prado.ts'

const covers = firstCovers()
const nothing = { getItem: () => null }

describe('the cover that starts with the code', () => {
  const cover = `/museums/${prado.museum.id}/images/${prado.coverFor('general').image.file}`

  it('is the one that the welcome shows to a new visitor', () => {
    expect(Object.keys(covers)).toEqual([prado.museum.id])
    expect(coverToPreload(`/${prado.museum.id}`, covers, nothing)).toBe(cover)
  })

  it('loads on the welcome only, also at the address of the site', () => {
    expect(coverToPreload(`/${prado.museum.id}`, covers, nothing)).toBe(cover)
    expect(coverToPreload('/', covers, nothing)).toBe(cover)
    expect(coverToPreload(`/${prado.museum.id}/room/12`, covers, nothing)).toBeUndefined()
    expect(coverToPreload('/nowhere', covers, nothing)).toBeUndefined()
  })

  it('does not load when the visitor chose an interest, which has another cover', () => {
    const chosen = (interest: string) => ({ getItem: () => JSON.stringify({ interest }) })
    expect(coverToPreload(`/${prado.museum.id}`, covers, chosen('history'))).toBeUndefined()
    expect(coverToPreload(`/${prado.museum.id}`, covers, chosen('general'))).toBe(cover)
  })
})
