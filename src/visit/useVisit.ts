import { useMemo, useSyncExternalStore } from 'react'
import type { Guide } from '../catalog/guide.ts'
import { planRoute, type Route } from '../route/planRoute.ts'
import { cleanVisit, emptyVisit, enterRoom, progressOf, startRoute, type Progress, type Visit } from './visit.ts'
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

export interface VisitControls {
  visit: Visit
  route: Route | undefined
  progress: Progress | undefined
  enter(roomId: string): void
  start(minutes: number, startRoomId: string): void
  end(): void
}

export function useVisit(guide: Guide): VisitControls {
  const museumId = guide.museum.id
  const saved = useSyncExternalStore(store.subscribe, () => store.get(museumId))
  return useMemo(() => {
    const visit = cleanVisit(saved, (roomId) => guide.room(roomId) !== undefined)
    const route = visit.plan ? planRoute(guide.museum, visit.plan.startRoomId, visit.plan.minutes, guide.graph) : undefined
    return {
      visit,
      route,
      progress: route && progressOf(route, visit, guide.graph),
      enter: (roomId) => store.set(museumId, enterRoom(visit, roomId)),
      start: (minutes, startRoomId) => store.set(museumId, startRoute(minutes, startRoomId)),
      end: () => store.set(museumId, emptyVisit),
    }
  }, [saved, guide, museumId])
}
