import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { targetOf } from './qrTarget.ts'
import { arrivedAt } from '../visit/arrival.ts'
import { qrReader } from './readQr.ts'

type State =
  | { kind: 'starting' }
  | { kind: 'looking' }
  | { kind: 'no-camera'; reason: string }
  | { kind: 'other'; site: string }
  | { kind: 'unknown' }

/** Every so often, not every frame: a phone in the hand needs no more, and the battery lasts. */
const READ_EVERY_MS = 250

/** The camera inside the guide, for the QR codes of the rooms. The number of a room works without it. */
export function Scanner({ museumId, guide, onClose }: { museumId: string; guide?: Guide; onClose: () => void }) {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<State>({ kind: 'starting' })
  const closeScanner = useRef(onClose)
  closeScanner.current = onClose

  useEffect(() => {
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let isOpen = true
    const stop = () => {
      isOpen = false
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }

    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        return setState({ kind: 'no-camera', reason: 'This browser cannot use the camera here.' })
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      } catch (error) {
        const denied = error instanceof DOMException && error.name === 'NotAllowedError'
        return isOpen && setState({ kind: 'no-camera', reason: denied ? 'The guide has no permission to use the camera.' : 'There is no camera to use.' })
      }
      if (!isOpen) return stop()
      const read = await qrReader()
      if (!isOpen) return stop()
      if (!read) {
        stop()
        return setState({ kind: 'no-camera', reason: 'This browser cannot read QR codes.' })
      }
      const element = video.current!
      element.srcObject = stream
      await element.play().catch(() => {})
      setState({ kind: 'looking' })

      const look = async () => {
        if (!isOpen) return
        const text = element.readyState >= 2 ? await read(element).catch(() => undefined) : undefined
        if (!isOpen) return
        if (text !== undefined) {
          const target = targetOf(text, location.origin)
          if (target.kind === 'guide') {
            stop()
            arrivedAt(target.path)
            void navigate(target.path)
            return closeScanner.current()
          }
          // The camera goes on looking, for the code of the guide beside it.
          setState(target.kind === 'other' ? { kind: 'other', site: target.site } : { kind: 'unknown' })
        }
        timer = setTimeout(look, READ_EVERY_MS)
      }
      void look()
    })()
    return stop
  }, [navigate])

  return (
    <Dialog className="scanner" label="Scan a QR code" onClose={onClose}>
      {(close) => (
        <>
          <h2>Scan a QR code</h2>
          {state.kind === 'no-camera' ? (
            <p className="scanner-help">
              {state.reason} You can open the camera of your phone and point it at the code, or write the number of the room.
            </p>
          ) : (
            <>
              <div className="scanner-view" data-state={state.kind}>
                <video ref={video} muted playsInline aria-label="Camera" />
                <i aria-hidden="true" />
              </div>
              <p className="scanner-help" role="status">
                {state.kind === 'starting' && 'Opening the camera…'}
                {state.kind === 'looking' && 'Point the camera at the code beside the door of a room.'}
                {state.kind === 'other' && `This code leads to ${state.site}, outside the guide. It does not open here.`}
                {state.kind === 'unknown' && 'This code is not an address of the guide.'}
              </p>
            </>
          )}
          <RoomNumber guide={guide} onOpen={(roomId) => {
            close()
            const path = `/${museumId}/room/${roomId}`
            arrivedAt(path)
            void navigate(path)
          }} />
        </>
      )}
    </Dialog>
  )
}

function RoomNumber({ guide, onOpen }: { guide?: Guide; onOpen: (roomId: string) => void }) {
  const [problem, setProblem] = useState<string>()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const wanted = new FormData(event.currentTarget).get('room')?.toString().trim().toLowerCase() ?? ''
    if (!guide) return setProblem('The guide is still opening. Try again in a moment.')
    const room = guide.museum.rooms.find(({ number, id }) => number.toLowerCase() === wanted || id.toLowerCase() === wanted)
    if (room) onOpen(room.id)
    else setProblem(wanted ? `There is no room ${wanted.toUpperCase()} in the guide.` : 'Write the number of the room.')
  }
  return (
    <form className="scanner-room" onSubmit={submit} noValidate>
      <label htmlFor="room-number">Number of the room</label>
      <div>
        <input id="room-number" name="room" type="text" inputMode="text" autoComplete="off" enterKeyHint="go" placeholder="12" aria-describedby="room-problem" />
        <button type="submit" className="button">
          Open
        </button>
      </div>
      <p id="room-problem" role="alert">
        {problem}
      </p>
    </form>
  )
}
