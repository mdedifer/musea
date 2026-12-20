import { useEffect, useMemo, useRef, useState } from 'react'
import { boundsOf, distanceToEdge, type Point } from '../catalog/geometry.ts'
import { Icon } from '../ui/Icon.tsx'
import { planTones } from '../ui/theme.ts'
import type { PlanRoom, PlanScene } from './planScene.ts'

/** Metres around the building. */
const MARGIN = 4
/** Pixels on the screen of a number, when its room has space for it. */
const TEXT_PIXELS = 14
/** Nobody reads smaller words, such as the ones of a narrow corridor. They appear with the zoom. */
const LEGIBLE_PIXELS = 7
const ZOOM_STEP = 1.6
const MAX_ZOOM = ZOOM_STEP ** 4

interface Props {
  scene: PlanScene
  onOpen: (roomId: string) => void
}

/**
 * The plan from above. It covers the 3D plan while it loads and where it cannot run. It starts whole.
 * The legend under it names the collections: names beside the rooms would make the building smaller on a phone.
 */
export function FlatPlan({ scene, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState({ width: 1, height: 1 })
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => setScreen({ width, height }))
    observer.observe(scroller.current!.parentElement!)
    return () => observer.disconnect()
  }, [])

  const size = boundsOf(scene.rooms.flatMap(({ room }) => room.polygon))
  // A long building fits better along a tall screen. It turns to the same side as the 3D plan.
  const isTurned = size.maxX - size.minX > size.maxY - size.minY && screen.height > screen.width
  /** The plan has y up, and the screen has it down. */
  const put = useMemo(() => ([x, y]: Point): Point => (isTurned ? [-y, -x] : [x, -y]), [isTurned])
  const rooms = useMemo(
    () =>
      scene.rooms
        .map((planRoom) => ({ planRoom, outline: planRoom.room.polygon.map(put) }))
        // The last one is on top: the rooms beside the current one must not cover its white edge.
        .sort((a, b) => Number(a.planRoom.state === 'current') - Number(b.planRoom.state === 'current')),
    [scene, put],
  )
  const { minX, minY, maxX, maxY } = boundsOf(rooms.flatMap(({ outline }) => outline))
  const [width, height] = [maxX - minX + MARGIN * 2, maxY - minY + MARGIN * 2]
  const perMetre = Math.min(screen.width / width, screen.height / height) * zoom
  const textHeight = Math.min(8, Math.max(3, TEXT_PIXELS / perMetre))

  const focus = scene.rooms.find(({ state }) => state === 'current') ?? scene.rooms.find(({ state }) => state === 'next')
  const [focusX, focusY] = focus ? put(focus.middle) : [(minX + maxX) / 2, (minY + maxY) / 2]
  // A larger plan shows the current room in the middle. Nothing else on the page moves.
  useEffect(() => {
    const box = scroller.current!
    box.scrollLeft = ((focusX - minX + MARGIN) / width) * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = ((focusY - minY + MARGIN) / height) * box.scrollHeight - box.clientHeight / 2
  }, [zoom, focusX, focusY, minX, minY, width, height])

  const points = (line: Point[]) => line.map((point) => point.join(',')).join(' ')
  return (
    <>
      <div className="flat-plan" ref={scroller}>
        {/* The list of rooms under the plan has the same links for the keyboard and screen readers. */}
        <svg
          aria-hidden="true"
          viewBox={`${minX - MARGIN} ${minY - MARGIN} ${width} ${height}`}
          style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
        >
          {rooms.map(({ planRoom: { room, state, collection, artwork }, outline }) => (
            <polygon
              key={room.id}
              className="flat-room"
              data-state={state}
              fill={planTones(collection?.color)[artwork ? 'lit' : 'dim']}
              points={points(outline)}
              onClick={() => onOpen(room.id)}
            />
          ))}
          {scene.routeLines.map((line, index) => (
            <polyline key={index} className="flat-route" points={points(line.map(put))} />
          ))}
          {scene.nextLines.map((line, index) => (
            <polyline key={index} className="flat-next" points={points(line.map(put))} />
          ))}
          {rooms.map(({ planRoom }) => {
            const { room, state, artwork, collection, middle } = planRoom
            const [x, y] = put(middle)
            const height = captionHeight(planRoom, textHeight)
            if (height * perMetre < LEGIBLE_PIXELS) return null
            return (
              <text
                key={room.id}
                data-lit={artwork !== undefined}
                data-state={state}
                x={x}
                y={y}
                fontSize={height}
                stroke={planTones(collection?.color)[artwork ? 'lit' : 'dim']}
              >
                {captionOf(planRoom)}
              </text>
            )
          })}
        </svg>
      </div>
      <div className="plan-tools">
        <button type="button" className="icon-button" aria-label="Zoom in" aria-disabled={zoom >= MAX_ZOOM} onClick={() => setZoom(Math.min(MAX_ZOOM, zoom * ZOOM_STEP))}>
          <Icon name="plus" />
        </button>
        <button type="button" className="icon-button" aria-label="Zoom out" aria-disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom / ZOOM_STEP))}>
          <Icon name="minus" />
        </button>
        <button type="button" className="icon-button" aria-label="Whole plan" onClick={() => setZoom(1)}>
          <Icon name="whole" />
        </button>
      </div>
    </>
  )
}

/** The same words as on the 3D plan. */
function captionOf({ room, state }: PlanRoom): string {
  if (state === 'current') return 'You'
  return state === 'visited' ? `✓${room.number}` : room.number
}

/** The height of a caption that fits in its room, in metres. A word can run over a narrow corridor. */
function captionHeight(planRoom: PlanRoom, wanted: number): number {
  const { length } = captionOf(planRoom)
  const space = distanceToEdge(planRoom.room.polygon, planRoom.middle)
  const isWord = !/\d/.test(planRoom.room.number)
  return Math.min(wanted, space * 1.2, isWord ? 16 / length : (2 * space) / (0.72 * length))
}
