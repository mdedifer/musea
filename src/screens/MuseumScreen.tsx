import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router'
import { Plan } from '../plan/Plan.tsx'
import { RoomList } from '../plan/RoomList.tsx'
import { planRoute, ROUTE_MINUTES } from '../route/planRoute.ts'
import { ActiveRoute } from '../route/RoutePanel.tsx'
import { useScreen } from '../ui/useScreen.ts'
import { useMuseumScreen } from './MuseumLayout.tsx'
import { Tour, TOUR_STEPS, type TourStep } from './Tour.tsx'
import { Cover, Welcome } from './Welcome.tsx'

const FIRST_MINUTES = 60

export function MuseumScreen() {
  const { guide, visit, route, progress, like, start, askToEnd, openScan } = useMuseumScreen()
  const { museum } = guide
  const { interest } = visit
  const hereId = visit.currentRoomId ?? museum.entranceRoomId
  const [floorId, setFloorId] = useState(() => guide.room(hereId)!.floorId)
  // The time chosen in the tour is in its address, so a reload or a shared step keeps it.
  const [params] = useSearchParams()
  const minutesInAddress = ROUTE_MINUTES.find((option) => String(option) === params.get('minutes'))
  const [chosenMinutes, setMinutes] = useState<number>(minutesInAddress ?? FIRST_MINUTES)
  const minutes = minutesInAddress ?? chosenMinutes
  const [startRoomId, setStartRoomId] = useState(hereId)
  const preview = useMemo(
    () => planRoute(museum, startRoomId, minutes, interest, guide.graph),
    [museum, guide, startRoomId, minutes, interest],
  )
  useScreen(museum.name)

  // An address such as /<museum>#plan, opened from outside. The browser looks for the plan before the museum
  // has loaded, and the router keeps the scroll of later visits, so only the first screen goes there.
  // The welcome can also send the visitor to the plan before the museum arrives. Back and forward keep their own scroll.
  const { hash, key } = useLocation()
  const isNew = useNavigationType() !== 'POP' || key === 'default'
  useEffect(() => {
    if (isNew && hash.length > 1) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [])

  // The button that starts or ends the route goes away with its part of the screen, so the title takes the focus.
  const hasRoute = route !== undefined
  const hadRoute = useRef(hasRoute)
  useEffect(() => {
    if (hadRoute.current === hasRoute) return
    hadRoute.current = hasRoute
    // The next route starts where the last one ended.
    if (!hasRoute) setStartRoomId(hereId)
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [hasRoute])

  // Each question of the tour is a step in the history, so the back button of the browser goes one step back.
  const navigate = useNavigate()
  const step = TOUR_STEPS.find((name) => name === params.get('tour'))
  // The first question shows the last time chosen; the later ones carry it.
  const searchOf = (next: TourStep, time: number = minutes) => (next === 'time' ? '?tour=time' : `?tour=${next}&minutes=${time}`)
  const goTo = (next: TourStep, time: number = minutes) => void navigate({ search: searchOf(next, time) })
  const goBack = () => {
    // An address that someone opened at a step has no step before it in the history.
    if (key !== 'default') return void navigate(-1)
    const index = TOUR_STEPS.indexOf(step!)
    void navigate({ search: index > 0 ? searchOf(TOUR_STEPS[index - 1]) : '' }, { replace: true })
  }

  const begin = () => {
    start(minutes, startRoomId, interest)
    setFloorId(guide.room(startRoomId)!.floorId)
    void navigate({ search: '', hash: '#plan' }, { replace: true })
  }

  // Without the time, the later questions would show a route that the visitor did not choose.
  if ((step === 'interest' || step === 'route') && minutesInAddress === undefined) {
    return <Navigate to={{ search: '?tour=time' }} replace />
  }

  if (step) {
    return (
      <main>
        <Tour
          guide={guide}
          step={step}
          trip={{ minutes, startRoomId, interest }}
          route={preview}
          onMinutes={(chosen) => {
            setMinutes(chosen)
            goTo('interest', chosen)
          }}
          onInterest={(chosen) => {
            like(chosen)
            goTo('route')
          }}
          onStartRoom={setStartRoomId}
          onBack={goBack}
          onStart={begin}
        />
      </main>
    )
  }

  // The plan keeps its place in both cases, so the 3D view does not start again with the route.
  return (
    <main>
      <Welcome
        museum={museum}
        cover={<Cover guide={guide} artwork={guide.coverFor(interest)} />}
        hasRoute={hasRoute}
        onTour={() => goTo('time')}
        onScan={openScan}
      />
      <div className="museum-main">
        <Plan guide={guide} floorId={floorId} onFloorChange={setFloorId} visit={visit} route={route} progress={progress} />
        {route && progress && <ActiveRoute guide={guide} visit={visit} route={route} progress={progress} onEnd={askToEnd} />}
        <RoomList guide={guide} visit={visit} progress={progress} />
      </div>
    </main>
  )
}
