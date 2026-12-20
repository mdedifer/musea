import { Link } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Icon } from '../ui/Icon.tsx'
import { count, doorName, minutesText, roomTitle } from '../ui/roomText.ts'
import { roomStateOf, type Progress, type Visit } from '../visit/visit.ts'
import { ProgressLine } from '../visit/VisitBar.tsx'
import { interestNames, type Interest } from '../interest/interest.ts'
import type { Route } from './planRoute.ts'

interface PreviewProps {
  guide: Guide
  minutes: number
  interest: Interest
  route: Route
  onStart: () => void
}

/** The route of the choices in the welcome, stop by stop, before it starts. */
export function RoutePreview({ guide, minutes, interest, route, onStart }: PreviewProps) {
  if (route.stops.length === 0) return null
  return (
    <section className="route">
      <h2>
        {minutes} minutes: {interestNames[interest]}
      </h2>
      <p>
        <RouteSummary route={route} />
      </p>
      <StopList guide={guide} route={route} />
      <button type="button" className="button button-main button-wide" onClick={onStart}>
        Start my route
      </button>
    </section>
  )
}

interface ActiveProps {
  guide: Guide
  visit: Visit
  route: Route
  progress: Progress
  onEnd: () => void
}

export function ActiveRoute({ guide, visit, route, progress, onEnd }: ActiveProps) {
  return (
    <section className="route">
      <h2>
        Your {visit.plan!.minutes} minutes: {interestNames[visit.interest]}
      </h2>
      {progress.total > 0 && <ProgressLine progress={progress} />}
      <p>
        {progress.next
          ? `${progress.reached} of ${count(progress.total, 'stop')} reached.`
          : 'You reached every stop. Take the time you have left, or plan another route.'}
      </p>
      <StopList guide={guide} route={route} visit={visit} progress={progress} />
      <button type="button" className="button button-wide" onClick={onEnd}>
        End this route
      </button>
    </section>
  )
}

function RouteSummary({ route }: { route: Route }) {
  const artworks = route.stops.reduce((sum, stop) => sum + stop.artworkIds.length, 0)
  return (
    <>
      {count(route.stops.length, 'stop')} and {count(artworks, 'artwork')}. About {minutesText(route.lookMinutes)} to look and{' '}
      {minutesText(route.walkMinutes)} to walk. The route ends at the last stop, so keep some time for the way out.
    </>
  )
}

function StopList({ guide, route, visit, progress }: { guide: Guide; route: Route; visit?: Visit; progress?: Progress }) {
  return (
    <ol className="stops">
      {route.stops.map((stop) => {
        const room = guide.room(stop.roomId)!
        const state = visit ? roomStateOf(room.id, visit, progress?.next?.stop.roomId) : 'open'
        return (
          <li key={stop.roomId} data-state={state}>
            <Link to={`/${guide.museum.id}/room/${stop.roomId}`}>
              <b>{room.number}</b>
              <span>
                {roomTitle(room) ?? doorName(room)}
                <small>{stop.artworkIds.map((id) => guide.artwork(id)!.title).join(', ')}</small>
              </span>
              <span className="stop-side">
                {state === 'visited' && <Icon name="check" />}
                {state === 'current' && <Icon name="pin" />}
                <small>{state === 'visited' ? 'Visited' : state === 'current' ? 'You are here' : state === 'next' ? 'Next' : minutesText(stop.lookMinutes)}</small>
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
