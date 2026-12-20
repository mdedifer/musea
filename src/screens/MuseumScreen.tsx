import { useEffect, useMemo, useRef, useState } from 'react'
import { Plan } from '../plan/Plan.tsx'
import { RoomList } from '../plan/RoomList.tsx'
import { planRoute } from '../route/planRoute.ts'
import { ActiveRoute, RoutePreview } from '../route/RoutePanel.tsx'
import { useScreen } from '../ui/useScreen.ts'
import { useMuseumScreen } from './MuseumLayout.tsx'
import { Welcome } from './Welcome.tsx'

const FIRST_MINUTES = 60

export function MuseumScreen() {
  const { guide, visit, route, progress, like, start, end } = useMuseumScreen()
  const { museum } = guide
  const { interest } = visit
  const hereId = visit.currentRoomId ?? museum.entranceRoomId
  const [floorId, setFloorId] = useState(() => guide.room(hereId)!.floorId)
  const [minutes, setMinutes] = useState(FIRST_MINUTES)
  const [startRoomId, setStartRoomId] = useState(hereId)
  const preview = useMemo(
    () => planRoute(museum, startRoomId, minutes, interest, guide.graph),
    [museum, guide, startRoomId, minutes, interest],
  )
  const [hasCover, setHasCover] = useState(false)
  useScreen(museum.name)

  // The button that starts or ends the route goes away with its part of the screen, so the title takes the focus.
  const hasRoute = route !== undefined
  const hadRoute = useRef(hasRoute)
  useEffect(() => {
    if (hadRoute.current === hasRoute) return
    hadRoute.current = hasRoute
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [hasRoute])

  const begin = () => {
    start(minutes, startRoomId, interest)
    setFloorId(guide.room(startRoomId)!.floorId)
    window.scrollTo({ top: 0 })
  }
  const finish = () => {
    setStartRoomId(hereId)
    end()
    window.scrollTo({ top: 0 })
  }
  // The plan keeps its place in both cases, so the 3D view does not start again with the route.
  return (
    <main>
      {!route && (
        <Welcome
          guide={guide}
          trip={{ minutes, startRoomId, interest }}
          route={preview}
          onMinutes={setMinutes}
          onInterest={like}
          onStartRoom={setStartRoomId}
          onStart={begin}
          onCover={() => setHasCover(true)}
        />
      )}
      <div className="museum-main">
        {route && (
          // The plan needs the space.
          <h1 className="sr-only" tabIndex={-1}>
            {museum.name}
          </h1>
        )}
        <Plan
          guide={guide}
          floorId={floorId}
          onFloorChange={setFloorId}
          visit={visit}
          route={route ?? preview}
          progress={progress}
          isWaiting={!route && !hasCover}
        />
        {route && progress ? (
          <ActiveRoute guide={guide} visit={visit} route={route} progress={progress} onEnd={finish} />
        ) : (
          <RoutePreview guide={guide} minutes={minutes} interest={interest} route={preview} onStart={begin} />
        )}
        <RoomList guide={guide} visit={visit} progress={progress} />
      </div>
    </main>
  )
}
