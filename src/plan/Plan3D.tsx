import { Line, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type Ref, type RefObject } from 'react'
import { Color, type DirectionalLight, ExtrudeGeometry, MathUtils, Path, PerspectiveCamera, Shape, ShapeUtils, Vector2, Vector3 } from 'three'
import { boundsOf, insetOutline, type Point } from '../catalog/geometry.ts'
import { Icon } from '../ui/Icon.tsx'
import { resetCursor } from '../ui/scene3d.tsx'
import { planTones, type Theme } from '../ui/theme.ts'
import { frameView } from './camera.ts'
import { PlanLabels, useLabelLayout } from './PlanLabels.tsx'
import type { PlanRoom, PlanScene } from './planScene.ts'

// A model of the building without its roof. The heights are not real: a room with a guide has taller walls.
// Metres for a plan of 200 m. A smaller plan has lower walls.
const FLOOR_HEIGHT = 0.8
const WALL_HEIGHT = { guide: 4.5, collection: 2.6, none: 1.4 }
const WALL_WIDTH = 0.55
const ROUTE_HEIGHT = 2
const FULL_SIZE = 200
const FIELD_OF_VIEW = 30
/** A long building fits better along a tall screen, so the first view can come from two sides. */
const FIRST_DIRECTIONS = [9, -81].map((turn) =>
  new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(33), MathUtils.degToRad(turn)),
)
/** Free pixels at the sides and at the top and bottom, for the names outside the building. */
const MARGIN = { tall: { x: 72, y: 26 }, wide: { x: 20, y: 34 } }
/** Metres around the two ends of the walk to the next stop. */
const AROUND_STOP = 14
/** A finger moves a little during a tap. More than this is a turn of the plan. */
const TAP_PIXELS = 8

interface Props {
  scene: PlanScene
  floorId: string
  theme: Theme
  imageUrl: (file: string) => string
  onOpenRoom: (roomId: string) => void
  onOpenArtwork: (artworkId: string) => void
}

interface PlanCamera {
  zoom(factor: number): void
  turn(degrees: number): void
  showWhole(): void
  showRoom(middle: Point): void
}

export default function Plan3D({ scene, floorId, theme, imageUrl, onOpenRoom, onOpenArtwork }: Props) {
  const camera = useRef<PlanCamera>(null)
  const labels = useRef<HTMLDivElement>(null)
  const press = useRef({ x: 0, y: 0 })
  const here = scene.rooms.find(({ state }) => state === 'current')
  return (
    <>
      <div
        className="plan-stage"
        aria-hidden="true"
        onPointerDownCapture={({ clientX, clientY }) => (press.current = { x: clientX, y: clientY })}
        // The pictures float over the plan and let the fingers through, so a drag on one also turns the plan.
        onClickCapture={(event) => {
          const { clientX: x, clientY: y } = event
          if (Math.hypot(x - press.current.x, y - press.current.y) > TAP_PIXELS) return
          const picture = [...labels.current!.querySelectorAll<HTMLElement>('[data-shown="full"] [data-artwork]')].find(
            (element) => {
              const box = element.getBoundingClientRect()
              return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
            },
          )
          if (!picture) return
          event.stopPropagation()
          onOpenArtwork(picture.dataset.artwork!)
        }}
      >
        <Canvas
          className="plan-canvas"
          flat
          shadows="percentage"
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ fov: FIELD_OF_VIEW, near: 5, far: 2500 }}
        >
          <ambientLight intensity={1.75} />
          <Floor scene={scene} floorId={floorId} theme={theme} onOpenRoom={onOpenRoom} camera={camera} labels={labels} />
        </Canvas>
        <PlanLabels key={floorId} ref={labels} scene={scene} imageUrl={imageUrl} />
      </div>
      <div className="plan-tools">
        <PlanTool label="Zoom in" icon="plus" onClick={() => camera.current?.zoom(1 / 1.6)} />
        <PlanTool label="Zoom out" icon="minus" onClick={() => camera.current?.zoom(1.6)} />
        <PlanTool label="Turn left" icon="turnLeft" onClick={() => camera.current?.turn(-30)} />
        <PlanTool label="Turn right" icon="turnRight" onClick={() => camera.current?.turn(30)} />
        <PlanTool label="Whole plan" icon="whole" onClick={() => camera.current?.showWhole()} />
        {here && <PlanTool label="Go to my room" icon="pin" onClick={() => camera.current?.showRoom(here.middle)} />}
      </div>
    </>
  )
}

function PlanTool({ label, icon, onClick }: { label: string; icon: Parameters<typeof Icon>[0]['name']; onClick: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  )
}

/** The plan has x to the right and y up, seen from above. In the scene, up is the height. */
const at = ([x, y]: Point, height: number): [number, number, number] => [x, height, -y]

interface FloorProps extends Pick<Props, 'scene' | 'floorId' | 'theme' | 'onOpenRoom'> {
  camera: Ref<PlanCamera>
  labels: RefObject<HTMLDivElement | null>
}

function Floor({ scene, floorId, theme, onOpenRoom, camera, labels }: FloorProps) {
  const bounds = useMemo(() => boundsOf(scene.rooms.flatMap(({ room }) => room.polygon)), [floorId])
  // The first view shows the rooms that have something to see. A far hall can stay out of it.
  const outline = useMemo(() => {
    const worth = scene.rooms.filter(({ collection, artwork }) => collection || artwork)
    return (worth.length > 0 ? worth : scene.rooms).flatMap(({ room }) => room.polygon)
  }, [floorId])
  const size = Math.min(1, Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / FULL_SIZE)
  useEffect(() => resetCursor, [])
  return (
    <>
      <Sun bounds={bounds} size={size} />
      {scene.rooms.map((room) => (
        <RoomModel key={room.room.id} planRoom={room} theme={theme} size={size} onOpen={onOpenRoom} />
      ))}
      {scene.routeLines.map((line, index) => (
        <RouteLine key={`route-${index}`} line={line} height={ROUTE_HEIGHT * size} colour={theme.ink} width={2} isDashed />
      ))}
      {scene.nextLines.map((line, index) => (
        <RouteLine key={`next-${index}`} line={line} height={ROUTE_HEIGHT * size} colour={theme.ink} width={5} />
      ))}
      <CameraControls scene={scene} outline={outline} bounds={bounds} size={size} ref={camera} labels={labels} />
    </>
  )
}

/** The light comes from a side, so the walls have shadow and the rooms look like rooms. */
function Sun({ bounds, size }: { bounds: ReturnType<typeof boundsOf>; size: number }) {
  const light = useRef<DirectionalLight>(null)
  const invalidate = useThree((state) => state.invalidate)
  const [x, z] = [(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2]
  const reach = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / 2 + 5
  useEffect(() => {
    light.current!.target.position.set(x, 0, z)
    light.current!.target.updateMatrixWorld()
    light.current!.shadow.camera.updateProjectionMatrix()
    invalidate()
  }, [x, z, reach, invalidate])
  return (
    <directionalLight
      ref={light}
      castShadow
      intensity={1.9}
      position={[x - reach * 0.7, reach * 1.4, z - reach * 0.5]}
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-reach}
      shadow-camera-right={reach}
      shadow-camera-top={reach}
      shadow-camera-bottom={-reach}
      shadow-camera-near={1}
      shadow-camera-far={reach * 4}
      shadow-normalBias={0.3 * size}
    />
  )
}

interface RouteLineProps {
  line: Point[]
  height: number
  colour: string
  width: number
  isDashed?: boolean
}

function RouteLine({ line, height, colour, width, isDashed = false }: RouteLineProps) {
  const points = line.map((point) => at(point, height))
  return (
    <Line
      points={points}
      color={colour}
      lineWidth={width}
      dashed={isDashed}
      dashSize={1.6}
      gapSize={1.2}
      depthTest={false}
      renderOrder={1}
      raycast={() => null}
    />
  )
}

interface RoomModelProps {
  planRoom: PlanRoom
  theme: Theme
  /** 1 for a large museum, less for a small one. */
  size: number
  onOpen: (roomId: string) => void
}

function RoomModel({ planRoom, theme, size, onOpen }: RoomModelProps) {
  const { room, state, collection, artwork } = planRoom
  const [isHovered, setIsHovered] = useState(false)
  const wallHeight = WALL_HEIGHT[artwork ? 'guide' : collection ? 'collection' : 'none'] * size
  const [floor, walls] = useMemo(() => {
    const toPoints = (points: Point[]) => {
      const turned = points.map(([x, y]) => new Vector2(x, y))
      // three.js only turns the inner side of a wall to the inside when the outline goes against the clock.
      return ShapeUtils.isClockWise(turned) ? turned.reverse() : turned
    }
    const inside = insetOutline(room.polygon, WALL_WIDTH * size)
    const ring = new Shape(toPoints(room.polygon))
    ring.holes.push(new Path(toPoints(inside)))
    const raise = (shape: Shape, depth: number) =>
      new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2)
    return [raise(new Shape(toPoints(inside)), FLOOR_HEIGHT * size), raise(ring, FLOOR_HEIGHT * size + wallHeight)]
  }, [room, wallHeight, size])
  useEffect(
    () => () => {
      floor.dispose()
      walls.dispose()
    },
    [floor, walls],
  )

  const colours = useMemo(() => {
    const tones = planTones(collection?.color)
    const ink = new Color(theme.ink)
    const fill = new Color(artwork ? tones.lit : tones.dim)
    if (state === 'current') fill.lerp(ink, collection ? 0.35 : 0.12)
    if (state === 'visited') fill.lerp(new Color(tones.dim), 0.6)
    if (isHovered) fill.lerp(ink, 0.25)
    return { floor: fill, walls: fill.clone().lerp(ink, state === 'next' || state === 'current' ? 1 : 0.28) }
  }, [collection, artwork, state, theme, isHovered])

  const open = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta <= TAP_PIXELS) onOpen(room.id)
  }

  return (
    <group
      onClick={open}
      onPointerOver={(event) => {
        event.stopPropagation()
        if (event.pointerType === 'mouse') setIsHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setIsHovered(false)
        resetCursor()
      }}
    >
      <mesh geometry={floor} receiveShadow>
        <meshLambertMaterial color={colours.floor} />
      </mesh>
      <mesh geometry={walls} castShadow receiveShadow>
        <meshLambertMaterial color={colours.walls} />
      </mesh>
    </group>
  )
}

interface CameraControlsProps {
  scene: PlanScene
  outline: Point[]
  bounds: ReturnType<typeof boundsOf>
  size: number
  ref: Ref<PlanCamera>
  labels: RefObject<HTMLDivElement | null>
}

type CameraView = { position: Vector3; target: Vector3 }

function CameraControls({ scene, outline, bounds, size: planSize, ref, labels }: CameraControlsProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<CameraView>(undefined)
  /** The fingers of the visitor are on the plan. */
  const isTurning = useRef(false)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const layOutLabels = useLabelLayout(scene, labels, at)
  const here = scene.rooms.find(({ state }) => state === 'current')?.middle

  const viewOf = useCallback(
    (outline: Point[], direction: Vector3): CameraView => {
      const points = outline.flatMap((point) =>
        [0, WALL_HEIGHT.guide * planSize].map((height) => new Vector3(...at(point, height))),
      )
      const margin = MARGIN[size.width > size.height ? 'wide' : 'tall']
      const [width, height] = [size.width - 2 * margin.x, size.height - 2 * margin.y]
      // The margin makes the angle that the plan can use smaller.
      const angle = 2 * Math.atan(Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * (height / size.height))
      return frameView(points, direction, MathUtils.radToDeg(angle), width / height)
    },
    [planSize, size.width, size.height],
  )
  const wholeView = useCallback((direction: Vector3) => viewOf(outline, direction), [viewOf, outline])

  // With a route, the visitor needs three things: where they are, the next stop and the way between them.
  const walk = useMemo(() => {
    const next = scene.rooms.find(({ state }) => state === 'next')
    const ends = [here, next?.middle].filter((point) => point !== undefined)
    if (scene.nextLines.length === 0 && !next) return undefined
    const around = ends.flatMap(([x, y]): Point[] => {
      const reach = AROUND_STOP * planSize
      return [[x - reach, y - reach], [x + reach, y - reach], [x + reach, y + reach], [x - reach, y + reach]]
    })
    return [...scene.nextLines.flat(), ...around]
  }, [scene, planSize])
  const walkKey = walk?.join(' ')

  const firstDirection = useMemo(() => {
    const distance = (direction: Vector3) => {
      const { position, target } = viewOf(walk ?? outline, direction)
      return position.distanceTo(target)
    }
    return FIRST_DIRECTIONS.toSorted((a, b) => distance(a) - distance(b))[0]
  }, [viewOf, outline, walkKey])

  const roomView = useCallback(
    (direction: Vector3, [x, y]: Point): CameraView => {
      const whole = wholeView(direction)
      const target = new Vector3(x, 0, -y)
      return { target, position: whole.position.sub(whole.target).multiplyScalar(0.42).add(target) }
    },
    [wholeView],
  )

  const directionNow = () => camera.position.clone().sub(controls.current!.target).normalize()

  const apply = ({ position, target }: CameraView) => {
    camera.position.copy(position)
    controls.current!.target.copy(target)
    controls.current!.update()
    invalidate()
  }

  const moveTo = (view: CameraView) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(view)
    goal.current = view
    invalidate()
  }

  useImperativeHandle(ref, () => ({
    zoom(factor) {
      const { target } = goal.current ?? controls.current!
      const from = goal.current?.position ?? camera.position
      const { minDistance, maxDistance } = controls.current!
      const offset = from.clone().sub(target)
      offset.setLength(MathUtils.clamp(offset.length() * factor, minDistance, maxDistance))
      moveTo({ target: target.clone(), position: offset.add(target) })
    },
    turn(degrees) {
      const { target } = goal.current ?? controls.current!
      const from = goal.current?.position ?? camera.position
      const offset = from.clone().sub(target).applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(degrees))
      moveTo({ target: target.clone(), position: offset.add(target) })
    },
    showWhole: () => moveTo(wholeView(firstDirection)),
    showRoom: (middle) => moveTo(roomView(directionNow(), middle)),
  }))

  // A new floor or a new size of the screen shows its view at once. A new stop on the same floor is a trip.
  const framed = useRef<typeof wholeView>(undefined)
  useEffect(() => {
    const view = walk ? viewOf(walk, firstDirection) : wholeView(firstDirection)
    goal.current = undefined
    if (framed.current === wholeView) moveTo(view)
    else apply(view)
    framed.current = wholeView
  }, [viewOf, wholeView, firstDirection, walkKey])

  useFrame((_, delta) => {
    layOutLabels(camera, size, invalidate, isTurning.current)
    if (!goal.current) return
    const { position, target } = goal.current
    // Frames on demand: the first one can come after a long pause.
    const step = 1 - Math.exp(-9 * Math.min(delta, 0.05))
    camera.position.lerp(position, step)
    controls.current!.target.lerp(target, step)
    controls.current!.update()
    if (camera.position.distanceTo(position) < 0.2) {
      apply(goal.current)
      goal.current = undefined
    } else {
      invalidate()
    }
  })

  const maxDistance = useMemo(() => {
    const { position, target } = wholeView(firstDirection)
    return position.distanceTo(target) * 1.2
  }, [wholeView, firstDirection])

  return (
    <OrbitControls
      ref={controls}
      minDistance={40 * planSize}
      maxDistance={maxDistance}
      maxPolarAngle={MathUtils.degToRad(68)}
      screenSpacePanning={false}
      onStart={() => {
        goal.current = undefined
        isTurning.current = true
      }}
      onEnd={() => {
        isTurning.current = false
        invalidate()
      }}
      onChange={() => {
        const { target } = controls.current!
        target.x = MathUtils.clamp(target.x, bounds.minX, bounds.maxX)
        target.z = MathUtils.clamp(target.z, -bounds.maxY, -bounds.minY)
      }}
    />
  )
}
