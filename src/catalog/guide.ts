import { WalkingGraph } from '../route/graph.ts'
import type { Artist, Artwork, Museum, Room } from './schema.ts'

/** A museum with the lookups that the screens share. */
export class Guide {
  readonly museum: Museum
  readonly graph: WalkingGraph
  private readonly rooms: Map<string, Room>
  private readonly artworks: Map<string, Artwork>
  private readonly artists: Map<string, Artist>

  constructor(museum: Museum) {
    this.museum = museum
    this.graph = new WalkingGraph(museum)
    this.rooms = new Map(museum.rooms.map((room) => [room.id, room]))
    this.artworks = new Map(museum.artworks.map((artwork) => [artwork.id, artwork]))
    this.artists = new Map(museum.artists.map((artist) => [artist.id, artist]))
  }

  room(id: string | undefined | null): Room | undefined {
    return id ? this.rooms.get(id) : undefined
  }

  artwork(id: string | undefined): Artwork | undefined {
    return id ? this.artworks.get(id) : undefined
  }

  artistOf(artwork: Artwork): Artist {
    return this.artists.get(artwork.artistId)!
  }

  artworksIn(roomId: string): Artwork[] {
    return this.museum.artworks.filter((artwork) => artwork.roomId === roomId)
  }

  roomsOn(floorId: string): Room[] {
    return this.museum.rooms.filter((room) => room.floorId === floorId).sort(byNumber)
  }

  floorName(floorId: string): string {
    return this.museum.floors.find((floor) => floor.id === floorId)!.name
  }

  /** The artwork that stands for the museum: the first must-see, from the entrance room if it has one. */
  get cover(): Artwork {
    const { artworks, entranceRoomId } = this.museum
    const mustSee = artworks.filter((artwork) => artwork.priority === 1)
    return mustSee.find((artwork) => artwork.roomId === entranceRoomId) ?? mustSee[0] ?? artworks[0]
  }
}

const numberOrder = new Intl.Collator('en', { numeric: true })

function byNumber(a: Room, b: Room): number {
  return numberOrder.compare(a.number, b.number)
}
