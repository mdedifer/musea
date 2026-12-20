import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route as Screen, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Guide } from '../src/catalog/guide.ts'
import { museumSchema } from '../src/catalog/schema.ts'
import { INTERESTS } from '../src/interest/interest.ts'
import { planRoute } from '../src/route/planRoute.ts'
import { doorName } from '../src/ui/roomText.ts'
import { endRoute, enterRoom, progressOf, startRoute, type Visit } from '../src/visit/visit.ts'
import { VisitBar } from '../src/visit/VisitBar.tsx'

const read = (file: string) => JSON.parse(readFileSync(`data/prado/${file}.json`, 'utf8'))
const guide = new Guide(
  museumSchema.parse({
    ...read('museum'),
    ...Object.fromEntries(['floors', 'collections', 'rooms', 'connections', 'artists', 'artworks'].map((file) => [file, read(file)])),
  }),
)
const { museum } = guide

const progressIn = (visit: Visit) =>
  visit.plan
    ? progressOf(planRoute(museum, visit.plan.startRoomId, visit.plan.minutes, visit.interest, guide.graph), visit, guide.graph)
    : undefined

/** The bar as the visitor sees it on a screen. */
function barOn(path: string, visit: Visit): string {
  const bar = <VisitBar guide={guide} visit={visit} progress={progressIn(visit)} onEnter={() => {}} onEnd={() => {}} />
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Screen path="*" element={bar} />
      </Routes>
    </MemoryRouter>,
  )
}

const plan = `/${museum.id}`
const screenOf = (roomId: string) => `${plan}/room/${roomId}`

/** Follows the bar for some stops: to the room, then "I am here". */
function follow(start: Visit, stops: number): Visit {
  let visit = start
  for (let stop = 0; stop < stops; stop++) {
    const { roomId } = progressIn(visit)!.next!.stop
    const before = barOn(plan, visit)
    expect(before).toContain(`href="${screenOf(roomId)}"`)
    expect(before).toContain(doorName(guide.room(roomId)!))
    expect(before).toContain('route</span>')

    const there = barOn(screenOf(roomId), visit)
    expect(there).toContain('I am here')
    expect(there).toContain('route</span>')
    visit = enterRoom(visit, roomId)
    expect(barOn(screenOf(roomId), visit)).not.toContain('I am here')
  }
  return visit
}

describe('a route of 30 minutes', () => {
  it.each(INTERESTS)('goes from the first stop to the last one with the bar: %s', (interest) => {
    const visit = startRoute(30, museum.entranceRoomId, interest)
    const { total } = progressIn(visit)!
    expect(total).toBeGreaterThan(2)
    const last = follow(visit, total)
    expect(progressIn(last)).toMatchObject({ reached: total, next: undefined })
    expect(barOn(plan, last)).toContain('Finish')
  })

  it('stops halfway, and another interest starts from the same room', () => {
    const halfway = endRoute(follow(startRoute(30, museum.entranceRoomId, 'general'), 2))
    expect(progressIn(halfway)).toBeUndefined()
    expect(barOn(plan, halfway)).toBe('')
    expect(barOn(`${plan}/room/${halfway.currentRoomId}`, halfway)).not.toContain('Next stop')

    const again = startRoute(30, halfway.currentRoomId!, 'curiosities')
    const { total } = progressIn(again)!
    const reached = progressIn(again)!.reached
    expect(progressIn(follow(again, total - reached))!.next).toBeUndefined()
  })
})
