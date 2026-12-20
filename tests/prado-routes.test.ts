import { describe, expect, it } from 'vitest'
import { INTERESTS } from '../src/catalog/schema.ts'
import { priorityFor } from '../src/interest/interest.ts'
import { planRoute, ROUTE_MINUTES } from '../src/route/planRoute.ts'
import { prado } from './prado.ts'

// UT-01 to UT-04 (FR-07, FR-13) with the real plan: every start room, every time and every interest.
const { museum, graph } = prado
const doors = new Set(museum.connections.flatMap(({ from, to }) => [`${from}>${to}`, `${to}>${from}`]))
const galleries = new Set(museum.rooms.filter(({ kind }) => kind === 'gallery').map(({ id }) => id))

describe('routes in the Prado', () => {
  for (const minutes of ROUTE_MINUTES) {
    it(`from every room, for every interest, fit in ${minutes} minutes along real doors`, () => {
      for (const { id: start } of museum.rooms) {
        for (const interest of INTERESTS) {
          const route = planRoute(museum, start, minutes, interest, graph)
          expect(route.lookMinutes + route.walkMinutes, `${start} ${interest}`).toBeLessThanOrEqual(minutes + 1e-9)
          expect(route.stops.length, `${start} ${interest}`).toBeGreaterThan(0)
          let previous = start
          for (const stop of route.stops) {
            expect(galleries.has(stop.roomId)).toBe(true)
            expect(stop.path[0]).toBe(previous)
            expect(stop.path.at(-1)).toBe(stop.roomId)
            for (let step = 1; step < stop.path.length; step++) {
              expect(doors.has(`${stop.path[step - 1]}>${stop.path[step]}`), stop.path.join(' ')).toBe(true)
            }
            previous = stop.roomId
          }
        }
      }
    })
  }

  it('from the entrance in 90 minutes, takes every must-see of the interest before any other artwork', () => {
    for (const interest of INTERESTS) {
      const route = planRoute(museum, museum.entranceRoomId, 90, interest, graph)
      const inRoute = new Set(route.stops.flatMap(({ artworkIds }) => artworkIds))
      const chosen = museum.artworks.filter(({ id }) => inRoute.has(id))
      const lowest = Math.max(...chosen.map((artwork) => priorityFor(artwork, interest)))
      if (lowest > 1) {
        const mustSee = museum.artworks.filter((artwork) => priorityFor(artwork, interest) === 1)
        expect(mustSee.every(({ id }) => inRoute.has(id)), interest).toBe(true)
      }
    }
  })

  it('gives different routes to different interests from the same start and time', () => {
    const routes = INTERESTS.map((interest) =>
      planRoute(museum, museum.entranceRoomId, 60, interest, graph)
        .stops.flatMap(({ artworkIds }) => artworkIds)
        .join(),
    )
    expect(new Set(routes).size).toBe(INTERESTS.length)
  })
})
