import type { Artist, Artwork, Museum, Room } from '../catalog/schema.ts'

export interface SearchResults {
  rooms: Room[]
  artworks: Artwork[]
  artists: Artist[]
}

const LIMIT = 12

/** Every word of the query must start a word of the result. Accents and case do not count. */
export function searchMuseum(museum: Museum, query: string): SearchResults {
  const wanted = wordsOf(query)
  if (wanted.length === 0) return { rooms: [], artworks: [], artists: [] }
  const matches = (...texts: string[]) => {
    const words = wordsOf(texts.join(' '))
    return wanted.every((start) => words.some((word) => word.startsWith(start)))
  }
  const artistNames = new Map(museum.artists.map((artist) => [artist.id, artist.name]))
  const isExactNumber = (room: Room) => wanted.includes(room.number.toLowerCase())

  return {
    rooms: museum.rooms
      .filter((room) => matches('room', room.number, room.title))
      .sort((a, b) => Number(isExactNumber(b)) - Number(isExactNumber(a)))
      .slice(0, LIMIT),
    artworks: museum.artworks
      .filter((artwork) => matches(artwork.title, artwork.originalTitle, artwork.id, artistNames.get(artwork.artistId) ?? ''))
      .sort((a, b) => a.priority - b.priority)
      .slice(0, LIMIT),
    artists: museum.artists.filter((artist) => matches(artist.name)).slice(0, LIMIT),
  }
}

function wordsOf(text: string): string[] {
  return (
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
}
