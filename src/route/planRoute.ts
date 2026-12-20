import type { Artwork, Interest, Museum } from '../catalog/schema.ts'
import { priorityFor } from '../interest/interest.ts'
import { WalkingGraph } from './graph.ts'

export const ROUTE_MINUTES = [30, 60, 90] as const

export interface RouteStop {
  roomId: string
  artworkIds: string[]
  lookMinutes: number
  /** Walk from the previous stop. The first stop counts from the start room. */
  walkMinutes: number
  /** Rooms of that walk, with both ends. */
  path: string[]
}

export interface Route {
  startRoomId: string
  stops: RouteStop[]
  lookMinutes: number
  walkMinutes: number
}

type Draft = { order: string[]; artworks: Map<string, Artwork[]>; look: number; walk: number }

/**
 * Plans an open walk from the start room that never takes more than the given minutes.
 * Must-see artworks for the interest go in first; the next priorities only use the time that is left.
 * It can walk through a passage, but it only stops in galleries.
 * The same input always gives the same route.
 */
export function planRoute(
  museum: Museum,
  startRoomId: string,
  minutes: number,
  interest: Interest = 'general',
  graph = new WalkingGraph(museum),
): Route {
  const draft: Draft = { order: [], artworks: new Map(), look: 0, walk: 0 }
  const walkOf = (order: string[]) => {
    let total = 0
    let previous = startRoomId
    for (const roomId of order) {
      // No connection: the walk never fits.
      total += graph.leg(previous, roomId)?.minutes ?? Infinity
      previous = roomId
    }
    return total
  }

  const galleries = new Set(museum.rooms.filter((room) => room.kind === 'gallery').map((room) => room.id))
  for (const priority of [1, 2, 3]) {
    const pending = museum.artworks.filter((artwork) => priorityFor(artwork, interest) === priority && galleries.has(artwork.roomId))
    while (pending.length > 0) {
      let best: { index: number; order: string[]; walk: number; cost: number } | undefined
      pending.forEach((artwork, index) => {
        const { order, walk } = cheapestVisit(draft, artwork.roomId, walkOf)
        const cost = walk - draft.walk + artwork.minutes
        if (draft.look + artwork.minutes + walk > minutes) return
        if (!best || cost < best.cost) best = { index, order, walk, cost }
      })
      if (!best) break
      const [artwork] = pending.splice(best.index, 1)
      draft.look += artwork.minutes
      draft.artworks.set(artwork.roomId, [...(draft.artworks.get(artwork.roomId) ?? []), artwork])
      draft.order = shorten(best.order, walkOf)
      draft.walk = walkOf(draft.order)
    }
  }

  let previous = startRoomId
  const stops = draft.order.map((roomId): RouteStop => {
    const leg = graph.leg(previous, roomId)!
    const artworks = draft.artworks.get(roomId)!
    previous = roomId
    return {
      roomId,
      artworkIds: artworks.map((artwork) => artwork.id),
      lookMinutes: artworks.reduce((sum, artwork) => sum + artwork.minutes, 0),
      walkMinutes: leg.minutes,
      path: leg.path,
    }
  })
  return { startRoomId, stops, lookMinutes: draft.look, walkMinutes: draft.walk }
}

function cheapestVisit(draft: Draft, roomId: string, walkOf: (order: string[]) => number) {
  if (draft.artworks.has(roomId)) return { order: draft.order, walk: draft.walk }
  let best = { order: draft.order, walk: Infinity }
  for (let position = 0; position <= draft.order.length; position++) {
    const order = draft.order.toSpliced(position, 0, roomId)
    const walk = walkOf(order)
    if (walk < best.walk) best = { order, walk }
  }
  return best
}

/** 2-opt: reverses a part of the walk while that makes it shorter. */
function shorten(order: string[], walkOf: (order: string[]) => number): string[] {
  let best = order
  let walk = walkOf(order)
  for (let improved = true; improved; ) {
    improved = false
    for (let from = 0; from < best.length - 1; from++) {
      for (let to = from + 2; to <= best.length; to++) {
        const candidate = [...best.slice(0, from), ...best.slice(from, to).reverse(), ...best.slice(to)]
        const candidateWalk = walkOf(candidate)
        if (candidateWalk < walk - 1e-9) {
          best = candidate
          walk = candidateWalk
          improved = true
        }
      }
    }
  }
  return best
}
