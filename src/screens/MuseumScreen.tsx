import { useMemo, useState } from 'react'
import { Plan } from '../plan/Plan.tsx'
import { RoomList } from '../plan/RoomList.tsx'
import { planRoute } from '../route/planRoute.ts'
import { ActiveRoute, RouteChooser, type RouteChoice } from '../route/RoutePanel.tsx'
import { useScreen } from '../ui/useScreen.ts'
import { useMuseumScreen } from './MuseumLayout.tsx'

export function MuseumScreen() {
  const { guide, visit, route, progress, start, end } = useMuseumScreen()
  const { museum } = guide
  const firstRoomId = visit.currentRoomId ?? museum.entranceRoomId
  const [floorId, setFloorId] = useState(() => guide.room(firstRoomId)!.floorId)
  const [choice, setChoice] = useState<RouteChoice>({ minutes: undefined, startRoomId: firstRoomId })
  const preview = useMemo(
    () => (choice.minutes && !route ? planRoute(museum, choice.startRoomId, choice.minutes, guide.graph) : undefined),
    [choice, route, museum, guide],
  )
  useScreen(museum.name)

  return (
    <main className="museum-main">
      <header className="museum-title">
        <h1 tabIndex={-1}>{museum.name}</h1>
        <p>{museum.tagline}</p>
      </header>
      <Plan guide={guide} floorId={floorId} onFloorChange={setFloorId} visit={visit} route={route ?? preview} progress={progress} />
      {route && progress ? (
        <ActiveRoute
          guide={guide}
          visit={visit}
          route={route}
          progress={progress}
          onEnd={() => {
            setChoice({ minutes: undefined, startRoomId: firstRoomId })
            end()
          }}
        />
      ) : (
        <RouteChooser
          guide={guide}
          choice={choice}
          route={preview}
          onChoose={setChoice}
          onStart={() => {
            start(choice.minutes!, choice.startRoomId)
            setFloorId(guide.room(choice.startRoomId)!.floorId)
            // The button disappears. The plan now shows the way, so the title gets the focus.
            document.querySelector<HTMLElement>('h1')?.focus()
            window.scrollTo({ top: 0 })
          }}
        />
      )}
      <RoomList guide={guide} visit={visit} progress={progress} />
    </main>
  )
}
