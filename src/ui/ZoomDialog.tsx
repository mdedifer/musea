import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import { fitInside, keepOnScreen, MAX_SCALE, wholeImage, zoomAt, type Size, type View } from './zoom.ts'

interface Props {
  src: string
  alt: string
  image: Size
  onClose: () => void
}

type Point = { x: number; y: number }

const KEY_STEP = 80

export function ZoomDialog({ src, alt, image, onClose }: Props) {
  return (
    <Dialog className="zoom" label={alt} onClose={onClose}>
      {() => <Stage src={src} alt={alt} image={image} />}
    </Dialog>
  )
}

function Stage({ src, alt, image }: Omit<Props, 'onClose'>) {
  const ref = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [view, setView] = useState<View>(wholeImage)

  const change = (next: (view: View) => View) =>
    setView((current) => {
      const screen = { width: ref.current!.clientWidth, height: ref.current!.clientHeight }
      return keepOnScreen(next(current), fitInside(image, screen), screen)
    })

  const fromCentre = (event: { clientX: number; clientY: number }): Point => {
    const box = ref.current!.getBoundingClientRect()
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
  }

  const onPointerDown = (event: PointerEvent) => {
    ref.current!.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, fromCentre(event))
  }

  const onPointerMove = (event: PointerEvent) => {
    const before = [...pointers.current.values()]
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, fromCentre(event))
    const after = [...pointers.current.values()]
    const from = middle(before)
    const to = middle(after)
    const factor = after.length >= 2 ? spread(after) / Math.max(1, spread(before)) : 1
    change((current) => {
      const zoomed = zoomAt(current, factor, from)
      return { ...zoomed, x: zoomed.x + to.x - from.x, y: zoomed.y + to.y - from.y }
    })
  }

  const onPointerEnd = (event: PointerEvent) => pointers.current.delete(event.pointerId)

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key]
    if (!step) return
    event.preventDefault()
    change((current) => ({ ...current, x: current.x + step[0] * KEY_STEP, y: current.y + step[1] * KEY_STEP }))
  }

  useEffect(() => {
    const stage = ref.current!
    // React listens to the wheel as passive, and then the browser zooms the page too.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const point = fromCentre(event)
      change((current) => zoomAt(current, Math.exp(-event.deltaY / 400), point))
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [])

  const centre = { x: 0, y: 0 }
  return (
    <>
      <div
        ref={ref}
        className="zoom-stage"
        role="group"
        aria-label="Image. Use the arrow keys to move when it is enlarged."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={(event) => {
          const point = fromCentre(event)
          change((current) => (current.scale > 1 ? wholeImage : zoomAt(current, 3, point)))
        }}
        onKeyDown={onKeyDown}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
      </div>
      <div className="zoom-tools">
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom out"
          aria-disabled={view.scale === 1}
          onClick={() => change((current) => zoomAt(current, 1 / 1.6, centre))}
        >
          <Icon name="minus" />
        </button>
        <button type="button" className="icon-button" aria-label="Whole image" onClick={() => setView(wholeImage)}>
          <Icon name="whole" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Zoom in"
          aria-disabled={view.scale === MAX_SCALE}
          onClick={() => change((current) => zoomAt(current, 1.6, centre))}
        >
          <Icon name="plus" />
        </button>
      </div>
    </>
  )
}

function middle(points: Point[]): Point {
  const sum = points.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), { x: 0, y: 0 })
  return { x: sum.x / points.length, y: sum.y / points.length }
}

function spread([a, b]: Point[]): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
