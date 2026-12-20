import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import type { Artwork } from '../catalog/schema.ts'
import { INTERESTS, interestNames, type Interest } from '../interest/interest.ts'
import { ROUTE_MINUTES, type Route } from '../route/planRoute.ts'
import { Icon } from '../ui/Icon.tsx'
import { count, doorName, fullRoomName, minutesText } from '../ui/roomText.ts'
import { Cover, useCover } from './Welcome.tsx'

export const TOUR_STEPS = ['time', 'interest', 'route'] as const
export type TourStep = (typeof TOUR_STEPS)[number]

export const interestLines: Record<Interest, string> = {
  general: 'The works that everybody comes to see.',
  history: 'Who made them, for whom, and what happened around them.',
  technique: 'How they were painted: light, colour and brush.',
  curiosities: 'Hidden details and stories that few people notice.',
}

interface Props {
  guide: Guide
  step: TourStep
  trip: { minutes: number; startRoomId: string; interest: Interest }
  route: Route
  onMinutes: (minutes: number) => void
  onInterest: (interest: Interest) => void
  onStartRoom: (roomId: string) => void
  onBack: () => void
  onStart: () => void
}

/** The guided tour asks one thing on each screen: the time, the interest, and then shows the route. */
export function Tour({ guide, step, trip, route, onMinutes, onInterest, onStartRoom, onBack, onStart }: Props) {
  const artworks = route.stops.flatMap((stop) => stop.artworkIds.map((id) => guide.artwork(id)!))
  const { cover, choose } = useCover(guide, trip.interest, step === 'route' ? artworks : [])
  const title = useRef<HTMLHeadingElement>(null)
  // A new question takes the focus, so a screen reader reads it.
  useEffect(() => title.current?.focus({ preventScroll: true }), [step])

  const number = TOUR_STEPS.indexOf(step) + 1
  return (
    <section className="welcome tour" aria-labelledby="tour-title">
      <Cover guide={guide} artwork={cover} />
      <div className="welcome-panel">
        <div className="tour-top">
          <button type="button" className="tour-back" onClick={onBack}>
            <Icon name="back" /> Back
          </button>
          <p className="tour-count">
            Step {number} of {TOUR_STEPS.length}
          </p>
        </div>
        {step === 'time' && (
          <Question id="tour-title" title="How much time do you have?" ref={title}>
            <div className="tour-times">
              {ROUTE_MINUTES.map((minutes) => (
                <button key={minutes} type="button" aria-pressed={minutes === trip.minutes} onClick={() => onMinutes(minutes)}>
                  <b>{minutes}</b> min
                </button>
              ))}
            </div>
          </Question>
        )}
        {step === 'interest' && (
          <Question id="tour-title" title="What interests you most?" ref={title}>
            <ul className="tour-interests">
              {INTERESTS.map((interest) => (
                <li key={interest}>
                  <button type="button" aria-pressed={interest === trip.interest} onClick={() => onInterest(interest)}>
                    <b>{interestNames[interest]}</b>
                    <span>{interestLines[interest]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Question>
        )}
        {step === 'route' && (
          <Question id="tour-title" title={`${trip.minutes} minutes: ${interestNames[trip.interest]}`} ref={title}>
            <RouteSummary guide={guide} route={route} artworks={artworks} shownId={cover.id} onShow={choose}>
              <StartRoom guide={guide} roomId={trip.startRoomId} onChoose={onStartRoom} />
            </RouteSummary>
            <button type="button" className="button button-main" onClick={onStart} disabled={artworks.length === 0}>
              Start my route
            </button>
          </Question>
        )}
      </div>
    </section>
  )
}

function Question({ id, title, ref, children }: { id: string; title: string; ref: Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <>
      <h1 id={id} ref={ref} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </>
  )
}

interface SummaryProps {
  guide: Guide
  route: Route
  artworks: Artwork[]
  shownId: string
  onShow: (artworkId: string) => void
  children: ReactNode
}

/** What the route has, and its artworks in order: a tap shows one above. */
function RouteSummary({ guide, route, artworks, shownId, onShow, children }: SummaryProps) {
  const catalog = useCatalog()
  return (
    <div className="strip">
      <p className="tour-summary" role="status">
        {artworks.length > 0
          ? `${count(route.stops.length, 'stop')}, ${count(artworks.length, 'artwork')}, about ${minutesText(route.lookMinutes + route.walkMinutes)}`
          : 'No artwork fits. Choose more time or another start.'}
      </p>
      <ol>
        {artworks.map(({ id, title, image, roomId }) => (
          <li key={id}>
            <button type="button" aria-pressed={id === shownId} onClick={() => onShow(id)}>
              <img
                src={catalog.imageUrl(guide.museum.id, image.file, 'small')}
                alt={`${title}, ${doorName(guide.room(roomId)!)}`}
                width={image.width}
                height={image.height}
              />
            </button>
          </li>
        ))}
      </ol>
      <p>{children}</p>
    </div>
  )
}

function StartRoom({ guide, roomId, onChoose }: { guide: Guide; roomId: string; onChoose: (roomId: string) => void }) {
  return (
    <label className="start-room">
      Starts from{' '}
      <select value={roomId} onChange={(event) => onChoose(event.target.value)}>
        {guide.museum.floors.map((floor) => (
          <optgroup key={floor.id} label={floor.name}>
            {guide.roomsOn(floor.id).map((room) => (
              <option key={room.id} value={room.id}>
                {room.id === guide.museum.entranceRoomId ? 'the entrance' : fullRoomName(room)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
