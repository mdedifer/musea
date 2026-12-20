import type { Museum } from './schema.ts'

/** Rules that the schema cannot express. Returns one message per problem. */
export function findProblems(museum: Museum): string[] {
  const problems: string[] = []
  const roomIds = new Set(museum.rooms.map((room) => room.id))

  if (!roomIds.has(museum.entranceRoomId)) {
    problems.push(`entrance room ${museum.entranceRoomId} does not exist`)
  }

  const roomsWithArtworks = new Set(museum.artworks.map((artwork) => artwork.roomId))
  for (const room of museum.rooms) {
    if (room.kind !== 'gallery') continue
    if (!room.intro.trim()) problems.push(`gallery ${room.id} has no intro`)
    if (!roomsWithArtworks.has(room.id)) problems.push(`gallery ${room.id} has no artworks`)
  }

  const artworkIds = new Set(museum.artworks.map((artwork) => artwork.id))
  for (const clip of museum.audio) {
    const owners = clip.ownerType === 'room' ? roomIds : artworkIds
    if (!owners.has(clip.ownerId)) problems.push(`audio ${clip.file} belongs to unknown ${clip.ownerType} ${clip.ownerId}`)
    if (clip.ownerType === 'room' && clip.interest !== 'general') {
      problems.push(`audio ${clip.file} of a room must have the general interest`)
    }
  }

  const reached = new Set([museum.entranceRoomId])
  const pending = [museum.entranceRoomId]
  while (pending.length > 0) {
    const current = pending.pop()
    for (const { from, to } of museum.connections) {
      const next = from === current ? to : to === current ? from : undefined
      if (next && !reached.has(next)) {
        reached.add(next)
        pending.push(next)
      }
    }
  }
  for (const room of museum.rooms) {
    if (!reached.has(room.id)) problems.push(`room ${room.id} cannot be reached from the entrance`)
  }

  return problems
}
