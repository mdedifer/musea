import { useEffect, useRef } from 'react'
import { boundsOf, distanceToEdge, type Point } from '../catalog/geometry.ts'
import { planTones } from '../ui/theme.ts'
import type { PlanRoom, PlanScene } from './planScene.ts'

const MARGIN = 14

interface Props {
  scene: PlanScene
  onOpen: (roomId: string) => void
}

/** The plan from above. It covers the 3D plan while it loads and where it cannot run. */
export function FlatPlan({ scene, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const { minX, minY, maxX, maxY } = boundsOf(scene.rooms.flatMap(({ room }) => room.polygon))
  const focus = scene.rooms.find(({ state }) => state === 'current') ?? scene.rooms.find(({ state }) => state === 'next')
  const focusId = focus?.room.id

  // Brings the current room to the middle. Nothing else on the page moves.
  useEffect(() => {
    const box = scroller.current!
    const [x, y] = focus?.middle ?? [(minX + maxX) / 2, (minY + maxY) / 2]
    box.scrollLeft = ((x - minX) / (maxX - minX)) * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = ((maxY - y) / (maxY - minY)) * box.scrollHeight - box.clientHeight / 2
  }, [focusId, minX, minY, maxX, maxY])

  const points = (line: Point[]) => line.map(([x, y]) => `${x},${-y}`).join(' ')
  return (
    <div className="flat-plan" ref={scroller}>
      {/* The list of rooms under the plan has the same links for the keyboard and screen readers. */}
      <svg
        aria-hidden="true"
        viewBox={`${minX - MARGIN} ${-maxY - MARGIN} ${maxX - minX + MARGIN * 2} ${maxY - minY + MARGIN * 2}`}
      >
        {scene.rooms.map(({ room, state, collection, artwork }) => (
          <polygon
            key={room.id}
            className="flat-room"
            data-state={state}
            fill={planTones(collection?.color)[artwork ? 'lit' : 'dim']}
            points={points(room.polygon)}
            onClick={() => onOpen(room.id)}
          />
        ))}
        {scene.routeLines.map((line, index) => (
          <polyline key={index} className="flat-route" points={points(line)} />
        ))}
        {scene.nextLines.map((line, index) => (
          <polyline key={index} className="flat-next" points={points(line)} />
        ))}
        {scene.rooms.map((planRoom) => {
          const { room, state, artwork, middle: [x, y] } = planRoom
          return (
            <text key={room.id} data-lit={artwork !== undefined} data-state={state} x={x} y={-y} fontSize={numberHeight(planRoom)}>
              {state === 'visited' ? `✓${room.number}` : room.number}
            </text>
          )
        })}
        {scene.names.map(({ collection, position: [x, y] }) => (
          <text key={`${collection.id} ${x} ${y}`} className="flat-name" x={x} y={-y} fontSize={4.5} style={{ fill: planTones(collection.color).name }}>
            {collection.name}
          </text>
        ))}
      </svg>
    </div>
  )
}

/** The height of a number that fits in its room, in metres. A word can run over a narrow corridor. */
function numberHeight({ room, middle }: PlanRoom): number {
  const space = distanceToEdge(room.polygon, middle)
  const fits = /\d/.test(room.number) ? (2 * space) / (0.65 * room.number.length) : 16 / room.number.length
  return Math.min(4.5, space * 1.2, fits)
}
