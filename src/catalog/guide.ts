import { WalkingGraph } from '../route/graph.ts'
import { priorityFor, type Interest } from '../interest/interest.ts'
import type { Artist, Artwork, AudioClip, Collection, Museum, Room } from './schema.ts'

/** A museum with the lookups that the screens share. */
export class Guide {
  readonly museum: Museum
  readonly graph: WalkingGraph
  private readonly rooms: Map<string, Room>
  private readonly artworks: Map<string, Artwork>
  private readonly artists: Map<string, Artist>
  private readonly collections: Map<string, Collection>

  constructor(museum: Museum) {
    this.museum = museum
    this.graph = new WalkingGraph(museum)
    this.rooms = new Map(museum.rooms.map((room) => [room.id, room]))
    this.artworks = new Map(museum.artworks.map((artwork) => [artwork.id, artwork]))
    this.artists = new Map(museum.artists.map((artist) => [artist.id, artist]))
    this.collections = new Map(museum.collections.map((collection) => [collection.id, collection]))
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

  collectionOf(room: Room): Collection | undefined {
    return room.collectionId ? this.collections.get(room.collectionId) : undefined
  }

  /** The recording of a text. The text of a room is the same for every interest. */
  clipOf(ownerType: AudioClip['ownerType'], ownerId: string, interest: Interest): AudioClip | undefined {
    const wanted = ownerType === 'room' ? 'general' : interest
    return this.museum.audio.find((clip) => clip.ownerType === ownerType && clip.ownerId === ownerId && clip.interest === wanted)
  }

  /** How the visitor can change floor from this room. A room can have both. */
  waysUpFrom(roomId: string): ('stairs' | 'lift')[] {
    const kinds = this.museum.connections.filter(({ from, to }) => from === roomId || to === roomId).map(({ kind }) => kind)
    return (['stairs', 'lift'] as const).filter((kind) => kinds.includes(kind))
  }

  roomsOn(floorId: string): Room[] {
    return this.museum.rooms.filter((room) => room.floorId === floorId).sort(byNumber)
  }

  floorName(floorId: string): string {
    return this.museum.floors.find((floor) => floor.id === floorId)!.name
  }

  /** The artwork that stands for an interest: a must-see that the general visit does not have, if there is one. */
  coverFor(interest: Interest): Artwork {
    const { artworks, entranceRoomId } = this.museum
    const mustSee = artworks.filter((artwork) => priorityFor(artwork, interest) === 1)
    return (
      (interest !== 'general' && mustSee.find((artwork) => artwork.priority !== 1)) ||
      mustSee.find((artwork) => artwork.roomId === entranceRoomId) ||
      mustSee[0] ||
      artworks[0]
    )
  }
}

const numberOrder = new Intl.Collator('en', { numeric: true })

function byNumber(a: Room, b: Room): number {
  return numberOrder.compare(a.number, b.number)
}
