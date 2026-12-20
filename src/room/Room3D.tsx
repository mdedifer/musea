import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CanvasTexture, DoubleSide, MathUtils, Shape, SRGBColorSpace, TextureLoader, Vector3, type PerspectiveCamera, type Texture } from 'three'
import { contains, middleOf, type Point } from '../catalog/geometry.ts'
import { resetCursor } from '../ui/scene3d.tsx'
import type { Theme } from '../ui/theme.ts'
import type { Hung } from './hang.ts'
import { openPhoto, type LoadTexture } from './photo.ts'

const FIELD_OF_VIEW = 52
const EYES = 1.6
const LOWEST_CEILING = 4.5
const FRAME = 0.07
/** A finger moves a little during a tap. More than this turns the head. */
const TAP_PIXELS = 8

interface Props {
  outline: Point[]
  hung: Hung[]
  /** The artwork in front of the visitor. Undefined: the whole room. */
  focus: number | undefined
  theme: Theme
  imageUrl: (file: string, size: 'full' | 'small') => string
  onOpen: (artworkId: string) => void
}

const ceilingOver = (hung: Hung[]) => Math.max(LOWEST_CEILING, ...hung.map(({ middle, height }) => middle + height / 2 + 1))

/** The plan has x to the right and y up, seen from above. In the scene, up is the height. */
const at = ([x, y]: Point, height: number) => new Vector3(x, height, -y)

/** The room from the inside, at the height of the eyes, with the artworks at their real size. */
export default function Room3D(props: Props) {
  return (
    <Canvas className="room-canvas" aria-hidden="true" flat frameloop="demand" dpr={[1, 2]} camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 300 }}>
      <Room {...props} />
      <Visitor {...props} />
    </Canvas>
  )
}

function Room({ outline, hung, focus, theme, imageUrl, onOpen }: Props) {
  const ceiling = ceilingOver(hung)
  const floor = useMemo(() => new Shape().setFromPoints(outline.map(([x, y]) => ({ x, y }) as never)), [outline])
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => glow.dispose(), [glow])
  useEffect(() => resetCursor, [])
  return (
    <>
      <ambientLight intensity={2.2} />
      <directionalLight position={[3, 10, 6]} intensity={1.2} />
      <mesh rotation-x={-Math.PI / 2}>
        <shapeGeometry args={[floor]} />
        <meshBasicMaterial color="#2a211a" side={DoubleSide} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={ceiling}>
        <shapeGeometry args={[floor]} />
        <meshBasicMaterial color={theme.wallDeep} side={DoubleSide} />
      </mesh>
      {outline.map((from, index) => (
        <Wall key={index} from={from} to={outline[(index + 1) % outline.length]} height={ceiling} theme={theme} />
      ))}
      {hung.map((one, index) => (
        <Picture key={one.artwork.id} hung={one} isNear={index === focus} glow={glow} imageUrl={imageUrl} onOpen={onOpen} />
      ))}
    </>
  )
}

function Wall({ from, to, height, theme }: { from: Point; to: Point; height: number; theme: Theme }) {
  const [x, y] = [to[0] - from[0], to[1] - from[1]]
  const length = Math.hypot(x, y)
  const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  return (
    <group position={at(middle, 0)} rotation-y={Math.atan2(y, x)}>
      <mesh position-y={height / 2}>
        <planeGeometry args={[length, height]} />
        <meshLambertMaterial color={theme.wallLit} side={DoubleSide} />
      </mesh>
      <mesh position-y={0.1}>
        <boxGeometry args={[length, 0.2, 0.06]} />
        <meshBasicMaterial color={theme.wallDeep} />
      </mesh>
    </group>
  )
}

interface PictureProps {
  hung: Hung
  isNear: boolean
  glow: CanvasTexture
  imageUrl: Props['imageUrl']
  onOpen: (artworkId: string) => void
}

function Picture({ hung: { artwork, width, height, at: place, middle, facing }, isNear, glow, imageUrl, onOpen }: PictureProps) {
  const open = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta <= TAP_PIXELS) onOpen(artwork.id)
  }
  return (
    <group
      position={at(place, middle)}
      rotation-y={Math.atan2(facing[0], -facing[1])}
      onClick={open}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={resetCursor}
    >
      {/* The lamp over the picture. */}
      <mesh position={[0, height * 0.1, 0.01]} raycast={() => null}>
        <planeGeometry args={[width + 2.4, height + 2.6]} />
        <meshBasicMaterial map={glow} transparent depthWrite={false} />
      </mesh>
      <mesh position-z={0.03}>
        <boxGeometry args={[width + FRAME * 2, height + FRAME * 2, 0.06]} />
        <meshLambertMaterial color="#6b5233" />
      </mesh>
      <Photo url={imageUrl(artwork.image.file, 'small')} width={width} height={height} />
      {isNear && <Photo url={imageUrl(artwork.image.file, 'full')} width={width} height={height} lift={0.002} />}
    </group>
  )
}

interface PhotoProps {
  url: string
  width: number
  height: number
  lift?: number
}

/** A photo that does not load leaves its frame empty, or the small one in sight. The room stays. */
function Photo({ url, width, height, lift = 0 }: PhotoProps) {
  const invalidate = useThree((state) => state.invalidate)
  const [texture, setTexture] = useState<Texture>()
  useEffect(() => {
    const close = openPhoto(loadTexture, url, (loaded) => {
      loaded.colorSpace = SRGBColorSpace
      setTexture(loaded)
      invalidate()
    })
    return () => {
      setTexture(undefined)
      close()
    }
  }, [url, invalidate])
  if (!texture) return null
  return (
    <mesh position-z={0.065 + lift}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

const loadTexture: LoadTexture = (url, onLoad, onError) => new TextureLoader().load(url, onLoad, undefined, onError)

function glowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const light = context.createRadialGradient(64, 64, 8, 64, 64, 64)
  light.addColorStop(0, 'rgb(255 244 224 / 0.5)')
  light.addColorStop(1, 'rgb(255 244 224 / 0)')
  context.fillStyle = light
  context.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

interface View {
  position: Vector3
  target: Vector3
}

/** Walks to each artwork. One finger turns the head. */
function Visitor({ outline, hung, focus }: Props) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const canvas = useThree((state) => state.gl.domElement)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const target = useRef(new Vector3())
  const goal = useRef<View>(undefined)
  const hasEntered = useRef(false)

  const view = useMemo((): View => {
    const one = focus === undefined ? undefined : hung[focus]
    if (one) return viewOf(one, outline, size.width / size.height)
    return wholeRoom(outline, hung)
  }, [outline, hung, focus, size.width, size.height])

  useEffect(() => {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (hasEntered.current && !isCalm) {
      goal.current = view
    } else {
      goal.current = undefined
      camera.position.copy(view.position)
      target.current.copy(view.target)
      camera.lookAt(view.target)
    }
    hasEntered.current = true
    invalidate()
  }, [view, camera, invalidate])

  useFrame((_, delta) => {
    if (!goal.current) return
    const step = 1 - Math.exp(-5 * Math.min(delta, 0.05))
    camera.position.lerp(goal.current.position, step)
    target.current.lerp(goal.current.target, step)
    camera.lookAt(target.current)
    if (camera.position.distanceTo(goal.current.position) < 0.01 && target.current.distanceTo(goal.current.target) < 0.01) {
      goal.current = undefined
    } else {
      invalidate()
    }
  })

  useEffect(() => {
    let last: number | undefined
    const start = (event: PointerEvent) => {
      if (event.isPrimary) last = event.clientX
    }
    const turn = (event: PointerEvent) => {
      if (last === undefined || !event.isPrimary) return
      // The wall follows the finger.
      const perPixel = (2 * Math.atan(Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * camera.aspect)) / canvas.clientWidth
      const angle = (event.clientX - last) * perPixel
      last = event.clientX
      goal.current = undefined
      target.current.sub(camera.position).applyAxisAngle(new Vector3(0, 1, 0), angle).add(camera.position)
      camera.lookAt(target.current)
      invalidate()
    }
    const stop = () => (last = undefined)
    canvas.addEventListener('pointerdown', start)
    window.addEventListener('pointermove', turn)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      canvas.removeEventListener('pointerdown', start)
      window.removeEventListener('pointermove', turn)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [camera, canvas, invalidate])

  return null
}

/** In front of an artwork, as far as it needs to be seen whole, but always inside the room. */
function viewOf({ at: place, facing, width, height, middle }: Hung, outline: Point[], aspect: number): View {
  const tangent = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2))
  const wanted = Math.max(height / (1.5 * tangent), width / (1.6 * tangent * aspect), 0.9)
  const distance = Math.min(wanted, freeSpace(place, facing, outline))
  const eye: Point = [place[0] + facing[0] * distance, place[1] + facing[1] * distance]
  return { position: at(eye, middle), target: at(place, middle) }
}

/** In front of the first artwork, where its wall fills most of the screen and the next ones are in sight. */
function wholeRoom(outline: Point[], hung: Hung[]): View {
  const first = hung[0]
  if (!first) return { position: at(middleOf(outline), EYES), target: at(outline[0], EYES) }
  const middle = middleOf(outline)
  const length = Math.hypot(middle[0] - first.at[0], middle[1] - first.at[1]) || 1
  const back: Point = [(middle[0] - first.at[0]) / length, (middle[1] - first.at[1]) / length]
  const wall = ceilingOver(hung) / (2 * Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * 0.7)
  const distance = Math.min(wall, freeSpace(first.at, back, outline))
  return {
    position: at([first.at[0] + back[0] * distance, first.at[1] + back[1] * distance], EYES),
    target: at(first.at, EYES + 0.4),
  }
}

function freeSpace([x, y]: Point, [toX, toY]: Point, outline: Point[]): number {
  let free = 0.6
  while (free < 100 && contains(outline, [x + toX * (free + 0.8), y + toY * (free + 0.8)])) free += 0.2
  return free
}
