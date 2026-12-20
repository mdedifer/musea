import { useState, type ReactNode } from 'react'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import type { Artwork, MuseumInfo } from '../catalog/schema.ts'
import type { Interest } from '../interest/interest.ts'
import type { Route } from '../route/planRoute.ts'
import { InterestChoice, TimeChoice } from '../route/TripChoice.tsx'
import { count, doorName, fullRoomName, minutesText } from '../ui/roomText.ts'

interface Props {
  guide: Guide
  trip: { minutes: number; startRoomId: string; interest: Interest }
  route: Route
  onMinutes: (minutes: number) => void
  onInterest: (interest: Interest) => void
  onStartRoom: (roomId: string) => void
  onStart: () => void
  /** The picture is on the screen, or it failed. */
  onCover: () => void
}

/** The cover of a museum: its artworks, and the three questions that make the guide personal. */
export function Welcome({ guide, trip, route, onMinutes, onInterest, onStartRoom, onStart, onCover }: Props) {
  const { museum } = guide
  const [chosenId, setChosenId] = useState<string>()
  const artworks = route.stops.flatMap((stop) => stop.artworkIds.map((id) => guide.artwork(id)!))
  // A picture that is no longer on the route leaves its place to the cover of the interest.
  const shown = artworks.find(({ id }) => id === chosenId) ?? guide.coverFor(trip.interest)

  return (
    <WelcomeFrame museum={museum} cover={<Cover guide={guide} artwork={shown} onReady={onCover} />}>
      <TimeChoice value={trip.minutes} onChoose={onMinutes} />
      <InterestChoice value={trip.interest} onChoose={onInterest} />
      <RouteStrip guide={guide} route={route} artworks={artworks} shownId={shown.id} onShow={setChosenId}>
        <StartRoom guide={guide} roomId={trip.startRoomId} onChoose={onStartRoom} />
      </RouteStrip>
      <div className="welcome-actions">
        <button type="button" className="button button-main" onClick={onStart} disabled={artworks.length === 0}>
          Start my route
        </button>
        <a className="button" href="#plan">
          Just the plan
        </a>
      </div>
    </WelcomeFrame>
  )
}

/** Its text only needs the index of museums, so it is on the screen while the museum loads. */
export function WelcomeFrame({ museum, cover, children }: { museum: MuseumInfo; cover?: ReactNode; children?: ReactNode }) {
  return (
    <section className="welcome" aria-labelledby="museum-name">
      {cover}
      <div className="welcome-panel">
        <h1 id="museum-name" tabIndex={-1}>
          {museum.name}
        </h1>
        <p className="welcome-tagline">{museum.tagline}</p>
        {children ?? <div className="welcome-wait" role="status">Opening the museum…</div>}
        <p className="welcome-note">Student project, not affiliated with the museum.</p>
      </div>
    </section>
  )
}

function Cover({ guide, artwork, onReady }: { guide: Guide; artwork: Artwork; onReady: () => void }) {
  const catalog = useCatalog()
  const { image } = artwork
  return (
    <figure className="cover">
      <img
        key={artwork.id}
        src={catalog.imageUrl(guide.museum.id, image.file)}
        alt={image.alt}
        width={image.width}
        height={image.height}
        fetchPriority="high"
        onLoad={onReady}
        onError={onReady}
      />
      <figcaption>
        <b>{artwork.title}</b> {guide.artistOf(artwork).name}
      </figcaption>
    </figure>
  )
}

interface StripProps {
  guide: Guide
  route: Route
  artworks: Artwork[]
  shownId: string
  onShow: (artworkId: string) => void
  children: ReactNode
}

/** The artworks of the route, in order. They change with each choice, so the visitor sees what it does. */
function RouteStrip({ guide, route, artworks, shownId, onShow, children }: StripProps) {
  const catalog = useCatalog()
  return (
    <div className="strip">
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
      <p>
        <span role="status">
          {artworks.length > 0
            ? `${count(artworks.length, 'artwork')}, ${minutesText(route.walkMinutes)} of walk`
            : 'No artwork fits. Choose more time or another start'}
        </span>{' '}
        {children}
      </p>
    </div>
  )
}

function StartRoom({ guide, roomId, onChoose }: { guide: Guide; roomId: string; onChoose: (roomId: string) => void }) {
  return (
    <label className="start-room">
      from{' '}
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
