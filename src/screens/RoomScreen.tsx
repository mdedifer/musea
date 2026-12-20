import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ListenButton } from '../audio/ListenButton.tsx'
import type { Connection, Room } from '../catalog/schema.ts'
import { Icon } from '../ui/Icon.tsx'
import { count, doorName, fullRoomName, minutesText, roomTitle } from '../ui/roomText.ts'
import { useScreen } from '../ui/useScreen.ts'
import { takeArrival } from '../visit/arrival.ts'
import { Directions } from '../visit/Directions.tsx'
import { HungArtwork } from './HungArtwork.tsx'
import { useMuseumScreen } from './MuseumLayout.tsx'
import { NoPageInMuseum } from './NotFound.tsx'
import { Sources } from './Sources.tsx'

const ways: Record<Connection['kind'], string> = { door: 'Door to', stairs: 'Stairs to', lift: 'Lift to' }

export function RoomScreen() {
  const { roomId } = useParams()
  const { guide } = useMuseumScreen()
  const room = guide.room(roomId)
  if (!room) return <NoPageInMuseum title={`There is no room ${roomId} here`} />
  return <RoomPage key={room.id} room={room} />
}

function RoomPage({ room }: { room: Room }) {
  const { guide, visit, route, progress, enter } = useMuseumScreen()
  const { museum } = guide
  const { pathname } = useLocation()
  const artworks = guide.artworksIn(room.id)
  const stop = route?.stops.find(({ roomId }) => roomId === room.id)
  const isHere = visit.currentRoomId === room.id
  const title = roomTitle(room)
  useScreen(fullRoomName(room))

  useEffect(() => {
    if (takeArrival(pathname)) enter(room.id)
  }, [pathname, enter, room.id])

  return (
    <main className="room">
      <h1 tabIndex={-1} className="room-title">
        <span className="door-number" data-word={!/\d/.test(room.number)}>
          <span className="sr-only">{doorName(room) === room.number ? '' : 'Room '}</span>
          {room.number}
        </span>
        {title && <span>{title}</span>}
      </h1>
      <p className="room-place">
        {guide.floorName(room.floorId)}
        {artworks.length > 0 && `, ${count(artworks.length, 'artwork')}`}
        {stop && `, ${minutesText(stop.lookMinutes)} on your route`}
      </p>

      <div className="actions">
        {isHere ? (
          <p className="here" role="status">
            <Icon name="pin" /> You are here
          </p>
        ) : (
          <button type="button" className="button button-main" onClick={() => enter(room.id)}>
            <Icon name="pin" /> I am here
          </button>
        )}
        {room.intro && <ListenButton textId={`room:${room.id}`} text={`${fullRoomName(room)}. ${room.intro}`} />}
      </div>

      {room.intro ? <p className="prose">{room.intro}</p> : <p className="prose">There is no guide for this space. You can walk through it.</p>}

      {artworks.length > 0 && (
        <section aria-label="Artworks in this room" className="hanging">
          {artworks.map((artwork) => (
            <HungArtwork key={artwork.id} artwork={artwork} onRoute={stop?.artworkIds.includes(artwork.id)} />
          ))}
        </section>
      )}

      {isHere && progress?.next && (
        <section>
          <h2>Way to your next stop</h2>
          <Directions guide={guide} path={progress.next.path} />
        </section>
      )}

      <section>
        <h2>From here</h2>
        <ul className="ways">
          {guide.graph.neighbours(room.id).map(({ roomId, kind }) => {
            const next = guide.room(roomId)!
            return (
              <li key={`${kind}-${roomId}`}>
                <Link to={`/${museum.id}/room/${roomId}`}>
                  <Icon name={kind} />
                  <span>
                    <small>{ways[kind]}</small> {fullRoomName(next)}
                    {next.floorId !== room.floorId && ` (${guide.floorName(next.floorId)})`}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <Sources sources={room.sources} />
    </main>
  )
}
