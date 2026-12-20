import { Dialog } from '../ui/Dialog.tsx'
import { count } from '../ui/roomText.ts'
import type { Progress } from './visit.ts'

interface Props {
  progress: Progress
  /** Ends the route and goes back to the welcome. */
  onChooseAnother: () => void
  /** Ends the route and stays. */
  onGoFree: () => void
  onClose: () => void
}

export function EndRouteDialog({ progress, onChooseAnother, onGoFree, onClose }: Props) {
  const isDone = progress.next === undefined
  return (
    <Dialog className="sheet" label={isDone ? 'Your route is complete' : 'End your route'} onClose={onClose}>
      {(close) => (
        <>
          <h2>{isDone ? 'You reached every stop' : 'End your route?'}</h2>
          <p>
            {isDone
              ? 'Take the time you have left, or plan another route from here.'
              : `You reached ${progress.reached} of ${count(progress.total, 'stop')}. The app forgets this route.`}
          </p>
          <button
            type="button"
            className="button button-main button-wide"
            onClick={() => {
              close()
              onChooseAnother()
            }}
          >
            Choose another route
          </button>
          <div className="sheet-others">
            {!isDone && (
              <button type="button" className="button-quiet" data-autofocus onClick={close}>
                Keep my route
              </button>
            )}
            <button
              type="button"
              className="button-quiet"
              onClick={() => {
                close()
                onGoFree()
              }}
            >
              Go on without a route
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
