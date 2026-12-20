import { describe, expect, it } from 'vitest'
import type { Museum } from '../src/catalog/schema.ts'
import { searchMuseum } from '../src/search/searchMuseum.ts'

const museum = {
  rooms: [
    { id: '112', number: '112', title: 'Late portraits' },
    { id: '12A', number: '12A', title: 'Drawings' },
    { id: '12', number: '12', title: 'Vélez and the court' },
  ],
  artists: [{ id: 'velez', name: 'Andrés Vélez' }, { id: 'other', name: 'Other Painter' }],
  artworks: [
    { id: 'P2', artistId: 'velez', title: 'The Harvest', originalTitle: 'La cosecha', priority: 2 },
    { id: 'P1', artistId: 'velez', title: 'The Feast', originalTitle: 'La fiesta', priority: 1 },
    { id: 'P3', artistId: 'other', title: 'Still Life', originalTitle: 'Bodegón', priority: 3 },
  ],
} as unknown as Museum

const find = (query: string) => {
  const { rooms, artworks, artists } = searchMuseum(museum, query)
  return { rooms: rooms.map((r) => r.id), artworks: artworks.map((a) => a.id), artists: artists.map((a) => a.id) }
}

describe('search', () => {
  it('finds an artist without accents, with their artworks and rooms', () => {
    expect(find('velez')).toEqual({ rooms: ['12'], artworks: ['P1', 'P2'], artists: ['velez'] })
  })

  it('puts the exact room number first', () => {
    expect(find('12').rooms).toEqual(['12', '12A'])
    expect(find('room 12a').rooms).toEqual(['12A'])
  })

  it('finds an artwork by its original title or its inventory number', () => {
    expect(find('bodegon').artworks).toEqual(['P3'])
    expect(find('p3').artworks).toEqual(['P3'])
  })

  it('needs every word', () => {
    expect(find('velez harvest').artworks).toEqual(['P2'])
    expect(find('harvest painter').artworks).toEqual([])
  })

  it('shows every artwork of an artist', () => {
    const artworks = Array.from({ length: 30 }, (_, i) => ({ ...museum.artworks[0], id: `V${i}` }))
    expect(searchMuseum({ ...museum, artworks }, 'velez').artworks).toHaveLength(30)
  })

  it('finds nothing for an empty query', () => {
    expect(find('  ')).toEqual({ rooms: [], artworks: [], artists: [] })
  })
})
