import { describe, expect, it } from 'vitest'
import type { Artwork, Connection, Museum, Room } from '../src/catalog/schema.ts'
import { WalkingGraph } from '../src/route/graph.ts'
import { planRoute, type Route } from '../src/route/planRoute.ts'

// Rooms are 10 m squares in a row, so one door is 10 m: 0.2 minutes.
const room = (id: string, x: number, floorId = '0', kind: Room['kind'] = 'gallery') =>
  ({ id, floorId, kind, polygon: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]] }) as unknown as Room
const work = (id: string, roomId: string, priority: 1 | 2 | 3, minutes: number) =>
  ({ id, roomId, priority, minutes }) as Artwork
const door = (from: string, to: string, kind: Connection['kind'] = 'door'): Connection => ({ from, to, kind })
const museum = (rooms: Room[], connections: Connection[], artworks: Artwork[]) =>
  ({ rooms, connections, artworks }) as Museum

const total = (route: Route) => route.lookMinutes + route.walkMinutes
const order = (route: Route) => route.stops.map((stop) => stop.roomId)
const seen = (route: Route) => route.stops.flatMap((stop) => stop.artworkIds)

const row = [room('a', 0), room('b', 10), room('c', 20), room('d', 30)]
const rowDoors = [door('a', 'b'), door('b', 'c'), door('c', 'd')]

describe('walking graph', () => {
  it('follows the connections and counts the rooms in between', () => {
    const leg = new WalkingGraph(museum(row, rowDoors, [])).leg('a', 'd')!
    expect(leg.path).toEqual(['a', 'b', 'c', 'd'])
    expect(leg.minutes).toBeCloseTo(0.6)
  })

  it('works in both directions', () => {
    expect(new WalkingGraph(museum(row, rowDoors, [])).leg('d', 'a')!.path).toEqual(['d', 'c', 'b', 'a'])
  })

  it('prefers a longer walk on the same floor to stairs that take more time', () => {
    const graph = new WalkingGraph(museum(row, [...rowDoors, door('a', 'd', 'stairs')], []))
    expect(graph.leg('a', 'd')!.path).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('route', () => {
  it('orders the stops along the walk, not in the order of the data', () => {
    const works = [work('D', 'd', 1, 2), work('B', 'b', 1, 2), work('C', 'c', 1, 2)]
    expect(order(planRoute(museum(row, rowDoors, works), 'a', 30))).toEqual(['b', 'c', 'd'])
  })

  it('counts looking and walking', () => {
    const route = planRoute(museum(row, rowDoors, [work('B', 'b', 1, 3), work('D', 'd', 1, 4)]), 'a', 30)
    expect(route.lookMinutes).toBe(7)
    expect(route.walkMinutes).toBeCloseTo(0.6)
    expect(route.stops[1].path).toEqual(['b', 'c', 'd'])
  })

  it('leaves out an artwork when only the walk does not fit', () => {
    const data = museum(row, rowDoors, [work('D', 'd', 1, 30)])
    expect(planRoute(data, 'a', 30).stops).toEqual([])
    expect(seen(planRoute(data, 'd', 30))).toEqual(['D'])
  })

  it('follows the interest of the visitor', () => {
    const story = (priority: 1 | 2 | 3) => ({ text: 'Text', priority })
    const told = (history: 1 | 2 | 3) => ({ stories: { history: story(history), technique: story(3), curiosities: story(3) } })
    const works = [
      { ...work('B', 'b', 1, 5), ...told(3) },
      { ...work('D', 'd', 3, 5), ...told(1) },
    ] as Artwork[]
    const data = museum(row, rowDoors, works)
    expect(seen(planRoute(data, 'a', 6, 'general'))).toEqual(['B'])
    expect(seen(planRoute(data, 'a', 6, 'history'))).toEqual(['D'])
  })

  it('takes a far must-see before near artworks of less priority', () => {
    const works = [work('A', 'a', 3, 5), work('B', 'b', 2, 5), work('D', 'd', 1, 5)]
    expect(seen(planRoute(museum(row, rowDoors, works), 'a', 6))).toEqual(['D'])
  })

  it('uses the time that is left for the next priorities', () => {
    const works = [work('A', 'a', 3, 5), work('B', 'b', 2, 5), work('D', 'd', 1, 5)]
    expect(seen(planRoute(museum(row, rowDoors, works), 'a', 11))).toEqual(['B', 'D'])
  })

  it('groups the artworks of one room in one stop', () => {
    const works = [work('B1', 'b', 1, 2), work('C', 'c', 1, 2), work('B2', 'b', 2, 2)]
    const route = planRoute(museum(row, rowDoors, works), 'a', 30)
    expect(route.stops.map((stop) => stop.artworkIds)).toEqual([['B1', 'B2'], ['C']])
  })

  it('ignores rooms without a connection', () => {
    const data = museum([...row, room('island', 40)], rowDoors, [work('I', 'island', 1, 2), work('B', 'b', 2, 2)])
    expect(seen(planRoute(data, 'a', 30))).toEqual(['B'])
  })

  it('starts at and walks through passages, but does not stop there', () => {
    const rooms = [room('a', 0, '0', 'passage'), room('b', 10, '0', 'passage'), room('c', 20)]
    const works = [work('B', 'b', 1, 2), work('C', 'c', 1, 2)]
    const route = planRoute(museum(rooms, rowDoors.slice(0, 2), works), 'a', 30)
    expect(order(route)).toEqual(['c'])
    expect(route.stops[0].path).toEqual(['a', 'b', 'c'])
  })

  it('changes floor when the connection exists', () => {
    const data = museum([...row, room('up', 30, '1')], [...rowDoors, door('d', 'up', 'stairs')], [work('U', 'up', 1, 2)])
    const route = planRoute(data, 'a', 30)
    expect(route.stops[0].path).toEqual(['a', 'b', 'c', 'd', 'up'])
    expect(route.walkMinutes).toBeCloseTo(1.6)
  })

  it('gives an empty route for a start room that does not exist', () => {
    expect(planRoute(museum(row, rowDoors, [work('B', 'b', 1, 2)]), 'x', 30).stops).toEqual([])
  })

  // A grid of 10 x 10 rooms with 80 artworks, close to the size of a real museum.
  describe('in a large museum', () => {
    const rooms: Room[] = []
    const doors: Connection[] = []
    for (let i = 0; i < 100; i++) {
      const [x, y] = [(i % 10) * 10, Math.floor(i / 10) * 10]
      rooms.push({ id: `${i}`, floorId: '0', kind: 'gallery', polygon: [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]] } as unknown as Room)
      if (i % 10 < 9) doors.push(door(`${i}`, `${i + 1}`))
      if (i < 90) doors.push(door(`${i}`, `${i + 10}`))
    }
    const works = Array.from({ length: 80 }, (_, i) =>
      work(`W${i}`, `${(i * 37) % 100}`, i % 7 === 0 ? 1 : i % 2 === 0 ? 2 : 3, 2 + (i % 5)))
    const data = museum(rooms, doors, works)

    it.each([1, 30, 60, 90])('never takes more than %i minutes', (minutes) => {
      for (const start of ['0', '55', '99']) {
        const route = planRoute(data, start, minutes)
        const walk = route.stops.reduce((sum, stop) => sum + stop.walkMinutes, 0)
        const look = route.stops.reduce((sum, stop) => sum + stop.lookMinutes, 0)
        expect(walk + look).toBeLessThanOrEqual(minutes + 1e-9)
        expect(total(route)).toBeCloseTo(walk + look)
        expect(new Set(order(route)).size).toBe(route.stops.length)
      }
    })

    it.each(rooms.filter((_, i) => i % 9 === 0).map(({ id }) => id))('has no detour that a turn removes, from room %s', (start) => {
      const graph = new WalkingGraph(data)
      const walk = (stops: string[]) =>
        stops.reduce((sum, roomId, i) => sum + graph.leg(i === 0 ? start : stops[i - 1], roomId)!.minutes, 0)
      const stops = order(planRoute(data, start, 90))
      for (let from = 0; from < stops.length - 1; from++) {
        for (let to = from + 2; to <= stops.length; to++) {
          const other = [...stops.slice(0, from), ...stops.slice(from, to).reverse(), ...stops.slice(to)]
          expect(walk(other)).toBeGreaterThanOrEqual(walk(stops) - 1e-9)
        }
      }
    })

    it('fills most of the time', () => {
      expect(total(planRoute(data, '0', 60))).toBeGreaterThan(54)
    })

    it('is the same every time', () => {
      expect(planRoute(data, '0', 60)).toEqual(planRoute(data, '0', 60))
    })
  })
})
