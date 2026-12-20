import { z } from 'zod'
import { interestSchema, type Interest } from '../catalog/schema.ts'
import type { WalkingGraph } from '../route/graph.ts'
import type { Route, RouteStop } from '../route/planRoute.ts'

export const visitSchema = z.object({
  /** Changes the route and the texts. A visit from before the interests has none. */
  interest: interestSchema.default('general'),
  currentRoomId: z.string().nullable(),
  visitedRoomIds: z.array(z.string()),
  /** What the visitor asked for. The route comes from it, so it is not stored. */
  plan: z.object({ minutes: z.number().positive(), startRoomId: z.string() }).nullable(),
})

export type Visit = z.infer<typeof visitSchema>

export const emptyVisit: Visit = { interest: 'general', currentRoomId: null, visitedRoomIds: [], plan: null }

/** The visitor is now in this room. The room they leave counts as visited. */
export function enterRoom(visit: Visit, roomId: string): Visit {
  if (visit.currentRoomId === roomId) return visit
  const visited = new Set(visit.visitedRoomIds)
  if (visit.currentRoomId) visited.add(visit.currentRoomId)
  visited.delete(roomId)
  return { ...visit, currentRoomId: roomId, visitedRoomIds: [...visited] }
}

/** A new route starts a new visit. */
export function startRoute(minutes: number, startRoomId: string, interest: Interest): Visit {
  return { interest, currentRoomId: startRoomId, visitedRoomIds: [], plan: { minutes, startRoomId } }
}

/** Forgets the route and the visited rooms. The visitor is still in their room and likes the same. */
export function endRoute(visit: Visit): Visit {
  return { ...visit, visitedRoomIds: [], plan: null }
}

/** Drops rooms that the catalogue no longer has. */
export function cleanVisit(visit: Visit, roomExists: (roomId: string) => boolean): Visit {
  return {
    interest: visit.interest,
    currentRoomId: visit.currentRoomId && roomExists(visit.currentRoomId) ? visit.currentRoomId : null,
    visitedRoomIds: visit.visitedRoomIds.filter(roomExists),
    plan: visit.plan && roomExists(visit.plan.startRoomId) ? visit.plan : null,
  }
}

export interface Progress {
  /** Stops that the visitor has reached, with the current one. */
  reached: number
  total: number
  /** Undefined when every stop is reached. */
  next: { stop: RouteStop; walkMinutes: number; path: string[] } | undefined
}

/**
 * The next stop is the first one ahead of the last stop that the visitor reached, also when they are now
 * in a room between two stops. Stops that the visitor jumped over come at the end.
 */
export function progressOf(route: Route, visit: Visit, graph: WalkingGraph): Progress {
  const isReached = ({ roomId }: RouteStop) => roomId === visit.currentRoomId || visit.visitedRoomIds.includes(roomId)
  // The visited rooms are in the order of the visit.
  const walked = [...visit.visitedRoomIds, visit.currentRoomId]
  const lastStopId = walked.findLast((roomId) => route.stops.some((stop) => stop.roomId === roomId))
  const position = route.stops.findIndex((stop) => stop.roomId === lastStopId)
  const pending = route.stops.filter((stop) => !isReached(stop))
  const stop = pending.find((candidate) => route.stops.indexOf(candidate) > position) ?? pending[0]
  const leg = stop && graph.leg(visit.currentRoomId ?? route.startRoomId, stop.roomId)
  return {
    reached: route.stops.length - pending.length,
    total: route.stops.length,
    next: stop && { stop, walkMinutes: leg?.minutes ?? stop.walkMinutes, path: leg?.path ?? stop.path },
  }
}

/** The one thing to do next on a route. It depends on the room on the screen: to go there, or to say "I am here". */
export type Step = { kind: 'go' | 'arrive'; roomId: string; artworkId: string | undefined; walkMinutes: number } | { kind: 'done' }

export function stepOf(progress: Progress | undefined, seenRoomId: string | undefined): Step | undefined {
  if (!progress || progress.total === 0) return undefined
  if (!progress.next) return { kind: 'done' }
  const { stop: { roomId, artworkIds }, walkMinutes } = progress.next
  return { kind: seenRoomId === roomId ? 'arrive' : 'go', roomId, artworkId: artworkIds[0], walkMinutes }
}

export type RoomState = 'current' | 'next' | 'visited' | 'open'

export function roomStateOf(roomId: string, visit: Visit, nextRoomId: string | undefined): RoomState {
  if (roomId === visit.currentRoomId) return 'current'
  if (roomId === nextRoomId) return 'next'
  return visit.visitedRoomIds.includes(roomId) ? 'visited' : 'open'
}
