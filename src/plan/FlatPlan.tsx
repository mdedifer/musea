import { useEffect, useRef } from 'react'
import { boundsOf, type Point } from '../catalog/geometry.ts'
import { labelHeight, type PlanScene } from './planScene.ts'

const MARGIN = 4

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
        {scene.rooms.map(({ room, state }) => (
          <polygon
            key={room.id}
            className="flat-room"
            data-kind={room.kind}
            data-state={state}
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
          const { room, state, middle: [x, y] } = planRoom
          return (
            <text
              key={room.id}
              data-kind={room.kind}
              data-state={state}
              x={x}
              y={-y}
              fontSize={labelHeight(planRoom, 4.5)}
            >
              {state === 'visited' ? `✓${room.number}` : room.number}
            </text>
          )
        })}
      </svg>
    </div>
  )
}
