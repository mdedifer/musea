import type { Guide } from '../catalog/guide.ts'
import { distanceToEdge, middleOf, type Point } from '../catalog/geometry.ts'
import type { Room } from '../catalog/schema.ts'
import type { Route } from '../route/planRoute.ts'
import { roomStateOf, type Progress, type RoomState, type Visit } from '../visit/visit.ts'

export interface PlanRoom {
  room: Room
  state: RoomState
  middle: Point
}

/** One floor, ready to draw. The 3D and the flat plan show the same scene. */
export interface PlanScene {
  rooms: PlanRoom[]
  /** The whole route on this floor, one line for each part. */
  routeLines: Point[][]
  /** The walk to the next stop. */
  nextLines: Point[][]
}

/** The height of a number that fits in its room, in metres. A word can run over a narrow corridor. */
export function labelHeight({ room, middle }: PlanRoom, max: number): number {
  const space = distanceToEdge(room.polygon, middle)
  const fits = /\d/.test(room.number) ? (2 * space) / (0.65 * room.number.length) : 16 / room.number.length
  return Math.min(max, space * 1.2, fits)
}

const middles = new WeakMap<Room, Point>()

function middleOfRoom(room: Room): Point {
  let middle = middles.get(room)
  if (!middle) middles.set(room, (middle = middleOf(room.polygon)))
  return middle
}

export function sceneOf(guide: Guide, floorId: string, visit: Visit, route?: Route, progress?: Progress): PlanScene {
  const linesOf = (path: string[]) => linesOnFloor(path.map((id) => guide.room(id)!), floorId)
  return {
    rooms: guide.museum.rooms
      .filter((room) => room.floorId === floorId)
      .map((room) => ({
        room,
        state: roomStateOf(room.id, visit, progress?.next?.stop.roomId),
        middle: middleOfRoom(room),
      })),
    routeLines: route ? linesOf(wholePath(route)) : [],
    nextLines: progress?.next ? linesOf(progress.next.path) : [],
  }
}

function wholePath(route: Route): string[] {
  return route.stops.flatMap((stop, index) => (index === 0 ? stop.path : stop.path.slice(1)))
}

/** Cuts a path where it leaves the floor. */
export function linesOnFloor(path: Room[], floorId: string): Point[][] {
  const lines: Point[][] = []
  let line: Point[] = []
  for (const room of path) {
    if (room.floorId === floorId) {
      line.push(middleOfRoom(room))
    } else {
      lines.push(line)
      line = []
    }
  }
  return [...lines, line].filter(({ length }) => length > 1)
}
