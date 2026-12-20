import { useMemo, useSyncExternalStore } from 'react'
import type { Guide } from '../catalog/guide.ts'
import { planRoute, type Route } from '../route/planRoute.ts'
import type { Interest } from '../catalog/schema.ts'
import { cleanVisit, endRoute, enterRoom, progressOf, startRoute, type Progress, type Visit } from './visit.ts'
import { VisitStore } from './visitStore.ts'

// localStorage itself can throw when the browser blocks site data.
function browserStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => {} }
  }
}

const store = new VisitStore(browserStorage())
window.addEventListener('storage', () => store.refresh())

/** Whether the visitor has a route, before the museum file arrives. */
export function hasSavedRoute(museumId: string): boolean {
  return store.get(museumId).plan !== null
}

export interface VisitControls {
  visit: Visit
  route: Route | undefined
  progress: Progress | undefined
  enter(roomId: string): void
  /** Only without an active route: the route comes from it. */
  like(interest: Interest): void
  start(minutes: number, startRoomId: string, interest: Interest): void
  end(): void
}

export function useVisit(guide: Guide): VisitControls {
  const museumId = guide.museum.id
  const saved = useSyncExternalStore(store.subscribe, () => store.get(museumId))
  return useMemo(() => {
    const visit = cleanVisit(saved, (roomId) => guide.room(roomId) !== undefined)
    const route = visit.plan ? planRoute(guide.museum, visit.plan.startRoomId, visit.plan.minutes, visit.interest, guide.graph) : undefined
    return {
      visit,
      route,
      progress: route && progressOf(route, visit, guide.graph),
      enter: (roomId) => store.set(museumId, enterRoom(visit, roomId)),
      like: (interest) => store.set(museumId, { ...visit, interest }),
      start: (minutes, startRoomId, interest) => store.set(museumId, startRoute(minutes, startRoomId, interest)),
      end: () => store.set(museumId, endRoute(visit)),
    }
  }, [saved, guide, museumId])
}
