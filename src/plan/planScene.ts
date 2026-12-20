import type { Guide } from '../catalog/guide.ts'
import { boundsOf, contains, distanceToEdge, meetingPoint, middleOf, type Point } from '../catalog/geometry.ts'
import type { Artwork, Collection, Room } from '../catalog/schema.ts'
import { priorityFor } from '../interest/interest.ts'
import type { Route } from '../route/planRoute.ts'
import { roomStateOf, type Progress, type RoomState, type Visit } from '../visit/visit.ts'

export type PlanMark = 'entrance' | 'stairs' | 'lift'

export interface PlanRoom {
  room: Room
  state: RoomState
  middle: Point
  collection: Collection | undefined
  /** The artwork that stands for the room: the one on the route, or the most important one. */
  artwork: Artwork | undefined
  /** 1 for a must-see of the interest, or for a stop of the route. */
  priority: number
  /** The entrance and the ways to other floors. */
  marks: PlanMark[]
  /** The floor of the next stop, in the room where the walk leaves this one. */
  exitTo: string | undefined
}

/** The name of a collection, outside the building and beside its rooms. */
export interface PlanName {
  collection: Collection
  position: Point
  /** The middle of its rooms, to know on which side of them the name is. */
  from: Point
}

/** One floor, ready to draw. The 3D and the flat plan show the same scene. */
export interface PlanScene {
  rooms: PlanRoom[]
  names: PlanName[]
  /** The whole route on this floor, one line for each part. */
  routeLines: Point[][]
  /** The walk to the next stop. */
  nextLines: Point[][]
}

const middles = new WeakMap<Room, Point>()

export function middleOfRoom(room: Room): Point {
  let middle = middles.get(room)
  if (!middle) middles.set(room, (middle = middleOf(room.polygon)))
  return middle
}

export function sceneOf(guide: Guide, floorId: string, visit: Visit, route?: Route, progress?: Progress): PlanScene {
  const { museum } = guide
  const linesOf = (path: string[]) => linesOnFloor(path.map((id) => guide.room(id)!), floorId)
  const stops = new Map(route?.stops.map((stop) => [stop.roomId, stop.artworkIds]))
  const exit = progress?.next && exitOf(progress.next.path.map((id) => guide.room(id)!), floorId)
  const rooms = museum.rooms
    .filter((room) => room.floorId === floorId)
    .map((room): PlanRoom => {
      const onRoute = guide.artwork(stops.get(room.id)?.[0])
      const artwork = onRoute ?? mostImportant(guide.artworksIn(room.id), visit)
      return {
        room,
        state: roomStateOf(room.id, visit, progress?.next?.stop.roomId),
        middle: middleOfRoom(room),
        collection: guide.collectionOf(room),
        artwork,
        priority: onRoute ? 1 : artwork ? priorityFor(artwork, visit.interest) : 3,
        marks: [...(room.id === museum.entranceRoomId ? ['entrance' as const] : []), ...guide.waysUpFrom(room.id)],
        exitTo: exit?.room === room ? guide.floorName(exit.floorId) : undefined,
      }
    })
  return {
    rooms,
    names: namesOf(rooms),
    routeLines: route ? linesOf(wholePath(route)) : [],
    nextLines: progress?.next ? linesOf(progress.next.path) : [],
  }
}

function mostImportant(artworks: Artwork[], { interest }: Visit): Artwork | undefined {
  return artworks.toSorted((a, b) => priorityFor(a, interest) - priorityFor(b, interest))[0]
}

/** Rooms closer than this are the same group. Two walls and a narrow corridor, in metres. */
const SAME_GROUP = 4
const CLEARANCE = 5
/** A name further than this from its rooms would look like the name of others. */
const FURTHEST = 25

/**
 * One name for each collection of the floor, beside its largest group of rooms that has a free place.
 * The colour and the legend say the rest: a repeated name looks like a mistake.
 */
export function namesOf(rooms: PlanRoom[]): PlanName[] {
  const names = new Map<string, PlanName>()
  const outlines = rooms.map(({ room }) => room.polygon)
  for (const group of groupsOf(rooms).sort((a, b) => b.length - a.length)) {
    const collection = group[0].collection!
    if (names.has(collection.id)) continue
    const place = placeOutside(group.map(({ room }) => room.polygon), outlines)
    if (place) names.set(collection.id, { collection, ...place })
  }
  return [...names.values()]
}

function groupsOf(rooms: PlanRoom[]): PlanRoom[][] {
  const groups: PlanRoom[][] = []
  const pending = new Set(rooms.filter(({ collection }) => collection))
  for (const first of pending) {
    const group = [first]
    pending.delete(first)
    for (const member of group) {
      for (const other of pending) {
        if (other.collection !== first.collection || gapBetween(member.room, other.room) > SAME_GROUP) continue
        group.push(other)
        pending.delete(other)
      }
    }
    groups.push(group)
  }
  return groups
}

function gapBetween(a: Room, b: Room): number {
  const [one, two] = [boundsOf(a.polygon), boundsOf(b.polygon)]
  const x = Math.max(one.minX - two.maxX, two.minX - one.maxX, 0)
  const y = Math.max(one.minY - two.maxY, two.minY - one.maxY, 0)
  return Math.hypot(x, y)
}

/** Goes out from the group in the four directions, and stops at the first free place. */
function placeOutside(group: Room['polygon'][], outlines: Room['polygon'][]): { position: Point; from: Point } | undefined {
  const { minX, minY, maxX, maxY } = boundsOf(group.flat())
  const from: Point = [(minX + maxX) / 2, (minY + maxY) / 2]
  const isFree = (point: Point) =>
    outlines.every((outline) => !contains(outline, point) && distanceToEdge(outline, point) >= CLEARANCE - 0.01)
  for (let step = CLEARANCE; step <= FURTHEST; step += 1) {
    const places: Point[] = [
      [from[0], maxY + step],
      [from[0], minY - step],
      [minX - step, from[1]],
      [maxX + step, from[1]],
    ]
    const position = places.find(isFree)
    if (position) return { position, from }
  }
  return undefined
}

/** Where a walk leaves a floor for good. */
export function exitOf(path: Room[], floorId: string): { room: Room; floorId: string } | undefined {
  const last = path.findLastIndex((room) => room.floorId === floorId)
  const after = path[last + 1]
  return last >= 0 && after ? { room: path[last], floorId: path.at(-1)!.floorId } : undefined
}

function wholePath(route: Route): string[] {
  return route.stops.flatMap((stop, index) => (index === 0 ? stop.path : stop.path.slice(1)))
}

/** Cuts a path where it leaves the floor. The line goes through the doors, not across the walls. */
export function linesOnFloor(path: Room[], floorId: string): Point[][] {
  const lines: Point[][] = []
  let line: Point[] = []
  let before: Room | undefined
  for (const room of path) {
    if (room.floorId === floorId) {
      if (before && line.length > 0) line.push(meetingPoint(before.polygon, room.polygon))
      line.push(middleOfRoom(room))
    } else {
      lines.push(line)
      line = []
    }
    before = room
  }
  return [...lines, line].filter(({ length }) => length > 1)
}
