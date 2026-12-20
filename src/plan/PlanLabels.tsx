import { useCallback, useMemo, type Ref, type RefObject } from 'react'
import { Vector3, type PerspectiveCamera } from 'three'
import { contains, distanceToEdge, type Point } from '../catalog/geometry.ts'
import { Icon } from '../ui/Icon.tsx'
import { planTones } from '../ui/theme.ts'
import { placeLabels, type LabelBox } from './placeLabels.ts'
import type { PlanName, PlanRoom, PlanScene } from './planScene.ts'

// The labels are HTML over the canvas: they keep the size of the text of the page at any zoom.

const CAPTION_HEIGHT = 20
const PICTURE = { min: 34, max: 88, metres: 10 }

const WAYS_RANK = 4

const keyOfName = ({ collection, position }: PlanName) => `name ${collection.id} ${position.join(' ')}`

export function PlanLabels({ scene, imageUrl, ref }: { scene: PlanScene; imageUrl: (file: string) => string; ref: Ref<HTMLDivElement> }) {
  return (
    <div className="plan-labels" ref={ref}>
      {scene.names.map((name) => (
        <span key={keyOfName(name)} data-label={keyOfName(name)} className="plan-name" style={{ color: planTones(name.collection.color).name }}>
          {name.collection.name}
        </span>
      ))}
      {scene.rooms.map(({ room, state, artwork, collection, marks, exitTo }) => (
        <span
          key={room.id}
          data-label={room.id}
          className="plan-room"
          data-state={state}
          data-exit={exitTo !== undefined}
          data-lit={artwork !== undefined}
          style={{ ['--room' as string]: planTones(collection?.color).lit }}
        >
          {artwork && (
            <img
              data-artwork={artwork.id}
              src={imageUrl(artwork.image.file)}
              alt=""
              width={artwork.image.width}
              height={artwork.image.height}
              draggable={false}
            />
          )}
          <b>
            {state === 'current' && <Icon name="pin" />}
            {state === 'visited' && <Icon name="check" />}
            {state !== 'current' && marks.map((mark) => <Icon key={mark} name={mark === 'entrance' ? 'door' : mark} />)}
            {captionOf({ state, marks, room, exitTo })}
          </b>
        </span>
      ))}
    </div>
  )
}

function captionOf({ state, marks, room, exitTo }: Pick<PlanRoom, 'state' | 'marks' | 'room' | 'exitTo'>): string {
  const number = /\d/.test(room.number) ? room.number : ''
  if (state === 'current') return exitTo ? `You. Go to ${exitTo}` : 'You'
  if (state === 'next') return `Next ${room.number}`.trim()
  if (exitTo) return `To ${exitTo}`
  if (marks.includes('entrance')) return 'Entrance'
  return marks.length > 0 && !number ? '' : room.number
}

/** The order to give out the space on the screen. */
function rankOf({ state, exitTo, artwork, priority, marks, room }: PlanRoom): number {
  if (state === 'current') return 0
  if (state === 'next' || exitTo) return 1
  if (artwork && priority === 1) return 2
  // Here go the names of the collections, with 3.
  // A visitor with a wheelchair or a pram looks for the lift before any artwork of less importance.
  if (marks.length > 0) return WAYS_RANK
  if (artwork) return 4 + priority
  return /\d/.test(room.number) ? 9 : 10
}

interface Item {
  key: string
  rank: number
  position: Vector3
  from?: Vector3
  /** Pixels on the screen that a metre needs before the label appears. */
  minScale: number
  proportion?: number
}

type ToScene = (point: Point, height: number) => [number, number, number]

/** Moves the labels with the camera, without React: it runs on every frame. */
export function useLabelLayout(scene: PlanScene, container: RefObject<HTMLDivElement | null>, toScene: ToScene) {
  const items = useMemo(() => {
    const names = scene.names.map((name): Item => ({
      key: keyOfName(name),
      rank: 3,
      position: new Vector3(...toScene(name.position, 0)),
      from: new Vector3(...toScene(name.from, 0)),
      minScale: 0,
    }))
    const rooms = scene.rooms.map((planRoom): Item => {
      const { room, middle, artwork } = planRoom
      const rank = rankOf(planRoom)
      const isWord = !/\d/.test(room.number)
      const width = isWord && !planRoom.marks.includes('entrance') ? 60 : 8 * room.number.length + 4
      return {
        key: room.id,
        rank,
        position: new Vector3(...toScene(middle, 0)),
        minScale: rank <= 4 ? 0 : (width * (artwork ? 0.8 : 1)) / (2 * distanceToEdge(room.polygon, middle)),
        // The visitor is already there, so the space is for the next stop.
        proportion: artwork && planRoom.state !== 'current' ? Math.min(1.7, Math.max(0.6, artwork.image.width / artwork.image.height)) : undefined,
      }
    })
    return [...names, ...rooms].sort((a, b) => a.rank - b.rank)
  }, [scene, toScene])

  return useCallback(
    (camera: PerspectiveCamera, screen: { width: number; height: number }) => {
      const root = container.current
      if (!root) return
      const elements = new Map([...root.children].map((child) => [(child as HTMLElement).dataset.label, child as HTMLElement]))
      camera.updateMatrixWorld()
      const perMetre = screen.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
      const toScreen = (position: Vector3) => {
        const { x, y } = position.clone().project(camera)
        return { x: ((x + 1) / 2) * screen.width, y: ((1 - y) / 2) * screen.height }
      }

      const toPlan = (x: number, y: number): Point => {
        const ray = new Vector3((x / screen.width) * 2 - 1, 1 - (y / screen.height) * 2, 0.5).unproject(camera).sub(camera.position)
        const floor = ray.multiplyScalar(-camera.position.y / ray.y).add(camera.position)
        return [floor.x, -floor.z]
      }
      const isOutside = ({ x, y, width, height }: LabelBox) =>
        [0, 0.5, 1].every((right) =>
          [0, 0.5, 1].every((down) => {
            const point = toPlan(x + right * width, y + down * height)
            return scene.rooms.every(({ room }) => !contains(room.polygon, point))
          }),
        )

      const labels = items.flatMap((item) => {
        const element = elements.get(item.key)
        if (!element) return []
        const { x, y } = toScreen(item.position)
        const scale = perMetre / camera.position.distanceTo(item.position)
        const width = captionWidth(element)
        const isOut = x < 0 || y < 0 || x > screen.width || y > screen.height
        // From the best place to the last one.
        let boxes: LabelBox[] = []
        let hasPicture = false
        if (!isOut && item.from) {
          // A name over a room would look like the name of that room.
          boxes = nudged(besides(toScreen(item.from), { x, y }, element), screen).filter(isOutside)
        } else if (!isOut && scale >= item.minScale) {
          const caption = { x: x - width / 2, y: y - CAPTION_HEIGHT / 2, width, height: CAPTION_HEIGHT }
          const pictureHeight = Math.min(PICTURE.max, Math.max(PICTURE.min, scale * PICTURE.metres))
          boxes = item.rank <= 1 || item.rank === WAYS_RANK ? nudged(caption, screen) : [caption]
          if (item.proportion && (item.rank <= 6 || scale > 5)) {
            const full = Math.max(width, pictureHeight * item.proportion)
            const height = pictureHeight + CAPTION_HEIGHT
            hasPicture = true
            boxes.unshift({ x: x - full / 2, y: y + CAPTION_HEIGHT / 2 - height, width: full, height })
            element.style.setProperty('--picture', `${pictureHeight}px`)
          }
        }
        return [{ element, boxes, hasPicture }]
      })

      placeLabels(labels.map(({ boxes }) => boxes)).forEach((size, index) => {
        const { element, boxes, hasPicture } = labels[index]
        element.dataset.shown = size < 0 ? 'none' : hasPicture && size === 0 ? 'full' : 'small'
        if (size < 0) return
        // The bottom middle of the box stays on its place when the picture comes and goes.
        const { x, y, width, height } = boxes[size]
        element.style.transform = `translate(${x + width / 2}px, ${y + height}px) translate(-50%, -100%)`
      })
    },
    [items, scene, container],
  )
}

const widths = new WeakMap<HTMLElement, { text: string; width: number }>()

function captionWidth(element: HTMLElement): number {
  const caption = element.querySelector('b')
  if (!caption) return element.offsetWidth
  const text = `${element.dataset.state} ${caption.textContent}`
  const known = widths.get(element)
  if (known?.text === text) return known.width
  const width = caption.offsetWidth
  if (width > 0) widths.set(element, { text, width })
  return width
}

/** A word without a fixed place can move a little to find space, and stays on the screen. */
function nudged(box: LabelBox, screen: { width: number; height: number }): LabelBox[] {
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 4), max)
  const steps = [[0, 0], [0, 22], [0, -22], [26, 0], [-26, 0], [0, 44], [0, -44]]
  return steps.map(([x, y]) => ({
    ...box,
    x: clamp(box.x + x, screen.width - box.width - 4),
    y: clamp(box.y + y, screen.height - box.height - 4),
  }))
}

/** A name grows away from its rooms. */
function besides(from: { x: number; y: number }, to: { x: number; y: number }, element: HTMLElement): LabelBox {
  const [width, height] = [element.offsetWidth, element.offsetHeight]
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const x = to.x + ((to.x - from.x) / length) * (width / 2) - width / 2
  const y = to.y + ((to.y - from.y) / length) * (height / 2) - height / 2
  return { x, y, width, height }
}
