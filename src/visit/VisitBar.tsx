import { Link, useMatch } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Icon } from '../ui/Icon.tsx'
import { doorName, minutesText } from '../ui/roomText.ts'
import { stepOf, type Progress, type Visit } from './visit.ts'

interface Props {
  guide: Guide
  visit: Visit
  progress: Progress | undefined
  onEnter: (roomId: string) => void
  /** Asks before it ends: a wrong tap would lose the route. */
  onEnd: () => void
}

/** Where the visitor is and the one thing to do next, always under the thumb. */
export function VisitBar({ guide, visit, progress, onEnter, onEnd }: Props) {
  const atMuseum = useMatch('/:museumId')
  const seenRoomId = useMatch('/:museumId/room/:roomId')?.params.roomId
  const { museum } = guide
  const current = guide.room(visit.currentRoomId)
  const step = stepOf(progress, seenRoomId)
  // The welcome has its own main button at the bottom.
  if (!step && (!current || atMuseum)) return null

  return (
    <nav className="visit-bar" aria-label="Your visit">
      {progress && step && <ProgressLine progress={progress} />}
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
        {step?.kind === 'go' && (
          <Link className="visit-next" to={`/${museum.id}/room/${step.roomId}`}>
            <span>
              <small>Next: {guide.artwork(step.artworkId)?.title ?? 'stop'}</small>
              <b>
                <span>{doorName(guide.room(step.roomId)!)}</span> · {minutesText(step.walkMinutes)}
              </b>
            </span>
            <Icon name="forward" />
          </Link>
        )}
        {step?.kind === 'arrive' && (
          <button type="button" className="visit-next" onClick={() => onEnter(step.roomId)}>
            <span>
              <small>In {doorName(guide.room(step.roomId)!)}?</small>
              <b>I am here</b>
            </span>
            <Icon name="check" />
          </button>
        )}
        {step?.kind === 'done' && (
          <button type="button" className="visit-next" onClick={onEnd}>
            <span>
              <small>Last stop reached</small>
              <b>Finish</b>
            </span>
            <Icon name="check" />
          </button>
        )}
        {step && step.kind !== 'done' && (
          <button type="button" className="visit-end" onClick={onEnd}>
            <Icon name="close" />
            <span>
              End<span className="sr-only"> route</span>
            </span>
          </button>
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
