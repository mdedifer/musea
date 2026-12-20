import { Link, useLocation } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Icon } from '../ui/Icon.tsx'
import { doorName, minutesText } from '../ui/roomText.ts'
import type { Progress, Visit } from './visit.ts'

interface Props {
  guide: Guide
  visit: Visit
  progress: Progress | undefined
}

/** Where the visitor is and what comes next, always under the thumb. */
export function VisitBar({ guide, visit, progress }: Props) {
  const { pathname } = useLocation()
  const { museum } = guide
  const current = guide.room(visit.currentRoomId)
  const next = progress?.next
  const nextRoom = guide.room(next?.stop.roomId)
  if (!current && !progress) return null

  const nextPath = nextRoom && `/${museum.id}/room/${nextRoom.id}`
  return (
    <nav className="visit-bar" aria-label="Your visit">
      {progress && progress.total > 0 && <ProgressLine progress={progress} />}
      <div className="visit-bar-row">
        {current && (
          <Link className="visit-here" to={`/${museum.id}/room/${current.id}`}>
            <Icon name="pin" />
            <span>
              <span className="sr-only">You are in </span>
              {doorName(current)}
            </span>
          </Link>
        )}
        {nextRoom && next && (
          <Link className="visit-next" to={nextPath!} aria-current={pathname === nextPath ? 'page' : undefined}>
            <span>
              <small>Next stop</small>
              <b>
                <span>{doorName(nextRoom)}</span> · {minutesText(next.walkMinutes)}
              </b>
            </span>
            <Icon name="forward" />
          </Link>
        )}
        {progress && progress.total > 0 && !next && (
          <Link className="visit-next" to={`/${museum.id}`}>
            <span>
              <small>Last stop reached</small>
              <b>See your visit</b>
            </span>
            <Icon name="forward" />
          </Link>
        )}
      </div>
    </nav>
  )
}

export function ProgressLine({ progress: { reached, total } }: { progress: Progress }) {
  return (
    <div className="progress" role="img" aria-label={`${reached} of ${total} stops reached`}>
      {Array.from({ length: total }, (_, index) => (
        <i key={index} data-reached={index < reached} />
      ))}
    </div>
  )
}
