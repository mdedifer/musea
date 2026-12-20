import { Link } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import type { Room } from '../catalog/schema.ts'
import { Icon } from '../ui/Icon.tsx'
import { count, doorName, roomTitle } from '../ui/roomText.ts'
import { roomStateOf, type Progress, type RoomState, type Visit } from '../visit/visit.ts'

interface Props {
  guide: Guide
  visit: Visit
  progress: Progress | undefined
}

const stateTexts: Record<RoomState, string> = { current: 'You are here', next: 'Next stop', visited: 'Visited', open: '' }

/** The same rooms as the plan, as text. */
export function RoomList({ guide, visit, progress }: Props) {
  const stateOf = (room: Room) => stateTexts[roomStateOf(room.id, visit, progress?.next?.stop.roomId)]
  const pathOf = (room: Room) => `/${guide.museum.id}/room/${room.id}`

  return (
    <section className="room-list">
      <h2>All the rooms</h2>
      {guide.museum.floors.map((floor) => {
        const rooms = guide.roomsOn(floor.id)
        const galleries = rooms.filter((room) => room.kind === 'gallery')
        const passages = rooms.filter((room) => room.kind === 'passage')
        return (
          <section key={floor.id} aria-labelledby={`floor-${floor.id}`}>
            <h3 id={`floor-${floor.id}`}>{floor.name}</h3>
            {galleries.length === 0 && <p>No room on this floor has a guide yet.</p>}
            <ul className="galleries">
              {galleries.map((room) => (
                <li key={room.id}>
                  <Link to={pathOf(room)}>
                    <b>{room.number}</b>
                    <span>
                      {roomTitle(room) ?? doorName(room)}
                      <small>
                        {[count(guide.artworksIn(room.id).length, 'artwork'), stateOf(room)].filter(Boolean).join(', ')}
                      </small>
                    </span>
                    <Icon name="forward" />
                  </Link>
                </li>
              ))}
            </ul>
            {passages.length > 0 && (
              <details>
                <summary>{count(passages.length, 'room')} without a guide</summary>
                <ul className="passages">
                  {passages.map((room) => (
                    <li key={room.id}>
                      <Link to={pathOf(room)} aria-label={[doorName(room), stateOf(room)].filter(Boolean).join(', ')}>
                        {room.number}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )
      })}
    </section>
  )
}
