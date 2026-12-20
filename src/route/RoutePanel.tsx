import { useId } from 'react'
import { Link } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Icon } from '../ui/Icon.tsx'
import { count, doorName, fullRoomName, minutesText, roomTitle } from '../ui/roomText.ts'
import { roomStateOf, type Progress, type Visit } from '../visit/visit.ts'
import { ProgressLine } from '../visit/VisitBar.tsx'
import { ROUTE_MINUTES, type Route } from './planRoute.ts'

export interface RouteChoice {
  minutes: number | undefined
  startRoomId: string
}

interface ChooserProps {
  guide: Guide
  choice: RouteChoice
  /** The route for that choice, when there is a time. */
  route: Route | undefined
  onChoose: (choice: RouteChoice) => void
  onStart: () => void
}

export function RouteChooser({ guide, choice, route, onChoose, onStart }: ChooserProps) {
  const id = useId()
  return (
    <section className="route">
      <fieldset className="times">
        <legend>
          <h2>How much time do you have?</h2>
        </legend>
        {ROUTE_MINUTES.map((minutes) => (
          <label key={minutes}>
            <input
              type="radio"
              name={`${id}-minutes`}
              checked={choice.minutes === minutes}
              onChange={() => onChoose({ ...choice, minutes })}
            />
            <b>{minutes}</b> min
          </label>
        ))}
      </fieldset>

      <label className="start-room" htmlFor={`${id}-start`}>
        Start from
        <select id={`${id}-start`} value={choice.startRoomId} onChange={(event) => onChoose({ ...choice, startRoomId: event.target.value })}>
          {guide.museum.floors.map((floor) => (
            <optgroup key={floor.id} label={floor.name}>
              {guide.roomsOn(floor.id).map((room) => (
                <option key={room.id} value={room.id}>
                  {fullRoomName(room)}
                  {room.id === guide.museum.entranceRoomId ? ' (entrance)' : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {route && route.stops.length === 0 && (
        <p role="status">No artwork fits in {choice.minutes} minutes from this room. Choose more time or another start.</p>
      )}
      {route && route.stops.length > 0 && (
        <>
          <p role="status">
            <RouteSummary route={route} />
          </p>
          <button type="button" className="button button-main button-wide" onClick={onStart}>
            Start this route
          </button>
          <StopList guide={guide} route={route} />
        </>
      )}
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
      <h2>Your {visit.plan!.minutes} minute route</h2>
      {progress.total > 0 && <ProgressLine progress={progress} />}
      <p>
        {progress.next
          ? `${progress.reached} of ${count(progress.total, 'stop')} reached.`
          : 'You reached every stop. Take the time you have left, or plan another route.'}
      </p>
      <StopList guide={guide} route={route} visit={visit} progress={progress} />
      <button type="button" className="button button-wide" onClick={onEnd}>
        End this visit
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
