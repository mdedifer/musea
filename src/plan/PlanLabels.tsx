import { useCallback, useEffect, useMemo, useRef, type Ref, type RefObject } from 'react'
import { Vector3, type PerspectiveCamera } from 'three'
import { contains, distanceToEdge, type Point } from '../catalog/geometry.ts'
import { Icon } from '../ui/Icon.tsx'
import { planTones } from '../ui/theme.ts'
import { placeLabels, type Label, type LabelBox, type PlacedLabel } from './placeLabels.ts'
import type { PlanName, PlanRoom, PlanScene } from './planScene.ts'

// The labels are HTML over the canvas: they keep the size of the text of the page at any zoom.

const CAPTION_HEIGHT = 20
const PICTURE = { min: 34, max: 88, metres: 10 }

const WAYS_RANK = 4
/** The view of the whole floor has room for the pictures of the route and of the must-sees only. */
const PICTURE_RANK = 2
/** Pixels on the screen of a metre from which every room with a guide shows its picture. */
const CLOSE_SCALE = 5
/** A label on the screen stays until the camera is this much further than the one that brought it. */
const STAY = 0.85
/** While the camera moves, the labels follow their rooms and choose again only every so often. */
const CHOOSE_EVERY_MS = 150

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
        proportion: artwork && planRoom.state !== 'current' ? Math.min(2.2, Math.max(0.6, artwork.image.width / artwork.image.height)) : undefined,
      }
    })
    return [...names, ...rooms].sort((a, b) => a.rank - b.rank)
  }, [scene, toScene])

  // What each label showed the last time, and where.
  const memory = useMemo(() => new Map<string, Memory>(), [items])
  const chosenAt = useRef(-Infinity)
  const later = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(later.current), [])

  return useCallback(
    (camera: PerspectiveCamera, screen: { width: number; height: number }, invalidate: () => void) => {
      const root = container.current
      if (!root) return
      camera.updateMatrixWorld()
      const toScreen = (position: Vector3) => {
        const { x, y } = position.clone().project(camera)
        return { x: ((x + 1) / 2) * screen.width, y: ((1 - y) / 2) * screen.height }
      }

      const elements = new Map([...root.children].map((child) => [(child as HTMLElement).dataset.label, child as HTMLElement]))
      const perMetre = screen.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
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

      /** The places of a label from here. Each place keeps its index, so a label can keep the same one. */
      const labelOf = (item: Item, element: HTMLElement): Label => {
        const { x, y } = toScreen(item.position)
        const scale = perMetre / camera.position.distanceTo(item.position)
        const before = memory.get(item.key)?.chosen
        if (x < 0 || y < 0 || x > screen.width || y > screen.height) return { captions: [], before }
        if (item.from) {
          // A name over a room would look like the name of that room.
          return { captions: nudged(besides(toScreen(item.from), { x, y }, element), screen), fits: isOutside, before }
        }
        if (scale < item.minScale * (before ? STAY : 1)) return { captions: [], before }
        const width = captionWidth(element)
        const caption = { x: x - width / 2, y: y - CAPTION_HEIGHT / 2, width, height: CAPTION_HEIGHT }
        const captions = item.rank <= 1 || item.rank === WAYS_RANK ? nudged(caption, screen) : [caption]
        const { proportion } = item
        const close = CLOSE_SCALE * (before?.picture === undefined ? 1 : STAY)
        if (!proportion || (item.rank > PICTURE_RANK && scale <= close)) return { captions, before: before && { ...before, picture: undefined } }
        const height = Math.min(PICTURE.max, Math.max(PICTURE.min, scale * PICTURE.metres))
        return { captions, before, pictures: (box) => around(box, height * proportion, height), picturesFit: (place) => isOn(place, screen) }
      }

      const show = (element: HTMLElement, { caption, picture }: Pick<PlacedLabel, 'caption' | 'picture'>) => {
        element.dataset.shown = !caption ? 'none' : picture ? 'full' : 'small'
        // A label that goes keeps its place while it fades.
        if (!caption) return
        element.style.transform = `translate(${caption.x}px, ${caption.y}px)`
        if (!picture) return
        element.style.setProperty('--picture', `${picture.height}px`)
        element.style.setProperty('--picture-width', `${picture.width}px`)
        element.style.setProperty('--picture-x', `${picture.x - caption.x}px`)
        element.style.setProperty('--picture-y', `${picture.y - caption.y}px`)
      }

      const now = performance.now()
      clearTimeout(later.current)
      if (now - chosenAt.current < CHOOSE_EVERY_MS) {
        // Between two choices, every label stays in the same place next to its room. The last frame of a move chooses again.
        for (const item of items) {
          const element = elements.get(item.key)
          const chosen = memory.get(item.key)?.chosen
          if (!element || !chosen) continue
          const label = labelOf(item, element)
          const caption = label.captions[chosen.caption]
          const picture = caption && chosen.picture !== undefined ? label.pictures?.(caption)[chosen.picture] : undefined
          if (caption) show(element, { caption, picture: element.dataset.shown === 'full' ? picture : undefined })
        }
        later.current = setTimeout(invalidate, CHOOSE_EVERY_MS - (now - chosenAt.current))
        return
      }
      chosenAt.current = now

      const labels = items.flatMap((item) => {
        const element = elements.get(item.key)
        return element ? [{ element, item, label: labelOf(item, element) }] : []
      })
      // The first time, every label is new, and none needs the larger space.
      const isFirst = memory.size === 0
      placeLabels(labels.map(({ label }) => label), isFirst).forEach((placed, index) => {
        const { element, item } = labels[index]
        memory.set(item.key, { chosen: placed.chosen })
        show(element, placed)
      })
    },
    [items, scene, container, memory],
  )
}

interface Memory {
  chosen: PlacedLabel['chosen']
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

/** The places of a picture beside its words: over them, at the sides and under them. */
function around({ x, y, width, height }: LabelBox, pictureWidth: number, pictureHeight: number): LabelBox[] {
  const size = { width: pictureWidth, height: pictureHeight }
  const middle = x + (width - pictureWidth) / 2
  return [
    { ...size, x: middle, y: y - pictureHeight },
    { ...size, x: x + width, y: y + height - pictureHeight },
    { ...size, x: x - pictureWidth, y: y + height - pictureHeight },
    { ...size, x: x + width, y },
    { ...size, x: x - pictureWidth, y },
    { ...size, x: middle, y: y + height },
  ]
}

const isOn = ({ x, y, width, height }: LabelBox, screen: { width: number; height: number }) =>
  x >= 0 && y >= 0 && x + width <= screen.width && y + height <= screen.height

/** A name grows away from its rooms. */
function besides(from: { x: number; y: number }, to: { x: number; y: number }, element: HTMLElement): LabelBox {
  const [width, height] = [element.offsetWidth, element.offsetHeight]
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const x = to.x + ((to.x - from.x) / length) * (width / 2) - width / 2
  const y = to.y + ((to.y - from.y) / length) * (height / 2) - height / 2
  return { x, y, width, height }
}
