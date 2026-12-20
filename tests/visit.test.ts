import { describe, expect, it, vi } from 'vitest'
import type { Museum } from '../src/catalog/schema.ts'
import { WalkingGraph } from '../src/route/graph.ts'
import type { Route } from '../src/route/planRoute.ts'
import { cleanVisit, emptyVisit, endRoute, enterRoom, progressOf, roomStateOf, startRoute, stepOf, visitSchema, type Visit } from '../src/visit/visit.ts'
import { VisitStore } from '../src/visit/visitStore.ts'

const square = (id: string, x: number) => ({ id, polygon: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]] })
const graph = new WalkingGraph({
  rooms: ['a', 'b', 'c', 'd', 'e'].map((id, index) => square(id, index * 10)),
  connections: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']].map(([from, to]) => ({ from, to, kind: 'door' })),
} as unknown as Museum)
const stop = (roomId: string) => ({ roomId, artworkIds: [], lookMinutes: 1, walkMinutes: 1, path: [] })
const route: Route = { startRoomId: 'a', stops: [stop('b'), stop('c'), stop('d')], lookMinutes: 3, walkMinutes: 3 }
const visitOf = (currentRoomId: string | null, ...visitedRoomIds: string[]): Visit => ({
  ...emptyVisit,
  currentRoomId,
  visitedRoomIds,
})

describe('visit', () => {
  it('marks the room that the visitor leaves as visited', () => {
    expect(enterRoom(enterRoom(emptyVisit, 'a'), 'b')).toEqual(visitOf('b', 'a'))
  })

  it('does not change when the visitor scans the same room again', () => {
    const visit = visitOf('a')
    expect(enterRoom(visit, 'a')).toBe(visit)
  })

  it('a room that the visitor enters again is current, not visited', () => {
    expect(enterRoom(visitOf('b', 'a'), 'a')).toEqual(visitOf('a', 'b'))
  })

  it('a new route starts from zero', () => {
    expect(startRoute(30, 'a', 'history')).toEqual({ interest: 'history', currentRoomId: 'a', visitedRoomIds: [], plan: { minutes: 30, startRoomId: 'a' } })
  })

  it('forgets rooms that the museum no longer has', () => {
    const visit = { ...emptyVisit, currentRoomId: 'x', visitedRoomIds: ['a', 'y'], plan: { minutes: 30, startRoomId: 'z' } }
    expect(cleanVisit(visit, (id) => id === 'a')).toEqual(visitOf(null, 'a'))
  })

  it('the next stop is the first one ahead, with the walk from the current room', () => {
    const { next, reached, total } = progressOf(route, visitOf('a'), graph)
    expect([next?.stop.roomId, next?.path, reached, total]).toEqual(['b', ['a', 'b'], 0, 3])
  })

  it('a stop that the visitor jumped over comes after the ones ahead', () => {
    expect(progressOf(route, visitOf('c', 'a'), graph).next?.stop.roomId).toBe('d')
    expect(progressOf(route, visitOf('d', 'a', 'c'), graph).next?.stop.roomId).toBe('b')
  })

  it('a room between two stops does not send the visitor back', () => {
    const longer = { ...route, stops: [stop('b'), stop('c'), stop('e')] }
    expect(progressOf(longer, visitOf('d', 'a', 'c'), graph).next?.stop.roomId).toBe('e')
  })

  it('ends the route and forgets its rooms, but not the interest or the place of the visitor', () => {
    const visit = enterRoom(startRoute(30, 'a', 'history'), 'b')
    expect(endRoute(visit)).toEqual({ interest: 'history', currentRoomId: 'b', visitedRoomIds: [], plan: null })
  })

  it('asks for one thing at a time: to go to the next stop, then to say that they are there', () => {
    const progress = progressOf(route, visitOf('a'), graph)
    expect(stepOf(progress, undefined)).toMatchObject({ kind: 'go', roomId: 'b' })
    expect(stepOf(progress, 'a')).toMatchObject({ kind: 'go', roomId: 'b' })
    expect(stepOf(progress, 'b')).toMatchObject({ kind: 'arrive', roomId: 'b' })
    expect(stepOf(progressOf(route, visitOf('b', 'a'), graph), 'b')).toMatchObject({ kind: 'go', roomId: 'c' })
    expect(stepOf(progressOf(route, visitOf('d', 'b', 'c'), graph), 'd')).toEqual({ kind: 'done' })
    expect(stepOf(undefined, 'b')).toBeUndefined()
  })

  it('reads a visit from before the interests', () => {
    const { interest, ...old } = visitOf('a')
    expect(visitSchema.parse(old)).toEqual({ ...old, interest })
  })

  it('there is no next stop at the end', () => {
    expect(progressOf(route, visitOf('d', 'b', 'c'), graph)).toEqual({ reached: 3, total: 3, next: undefined })
  })

  it('gives one state to each room', () => {
    const visit = visitOf('b', 'a')
    expect(['a', 'b', 'c', 'd'].map((id) => roomStateOf(id, visit, 'c'))).toEqual(['visited', 'current', 'next', 'open'])
  })
})

describe('visit store', () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = new Map(Object.entries(initial))
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) }
  }

  it('keeps the visit of each museum after a reload', () => {
    const storage = memory()
    new VisitStore(storage).set('one', visitOf('a'))
    const reloaded = new VisitStore(storage)
    expect(reloaded.get('one')).toEqual(visitOf('a'))
    expect(reloaded.get('two')).toEqual(emptyVisit)
  })

  it('starts again when the saved data is broken', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(new VisitStore(memory({ 'musea:visit:one': '{"currentRoomId":4}' })).get('one')).toEqual(emptyVisit)
  })

  it('still works when the browser does not let it save', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const store = new VisitStore({ getItem: () => null, setItem: () => { throw new Error('full') } })
    store.set('one', visitOf('a'))
    expect(store.get('one')).toEqual(visitOf('a'))
  })
})
