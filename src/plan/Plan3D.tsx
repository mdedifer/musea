import { Line, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type Ref } from 'react'
import { Color, EdgesGeometry, ExtrudeGeometry, MathUtils, PerspectiveCamera, Shape, Vector2, Vector3 } from 'three'
import { boundsOf, type Point } from '../catalog/geometry.ts'
import { Icon } from '../ui/Icon.tsx'
import type { Theme } from '../ui/theme.ts'
import { centreSeenFrom, fitDistance } from './camera.ts'
import { labelTexture, useLabelFont } from './labelTexture.ts'
import { labelHeight, type PlanRoom, type PlanScene } from './planScene.ts'

// Not real heights. The state of a room also changes its height, because colour alone
// is not enough to tell the rooms apart.
// Metres for a plan of 200 m. A smaller plan has lower blocks.
const BASE_HEIGHT = { passage: 3, gallery: 9 }
const EXTRA_HEIGHT = { open: 0, visited: -2, next: 4, current: 6 }
const FULL_SIZE = 200
const FIELD_OF_VIEW = 35
/** A long plan fits better along a tall screen, so the first view can come from two sides. */
const FIRST_DIRECTIONS = [24, -66].map((turn) =>
  new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(36), MathUtils.degToRad(turn)),
)
/** A finger moves a little during a tap. More than this is a turn of the plan. */
const TAP_PIXELS = 8
/** Below this scale the numbers of the passages are noise. */
const PASSAGE_LABEL_PIXELS_PER_METRE = 3.4

interface Props {
  scene: PlanScene
  floorId: string
  theme: Theme
  onOpen: (roomId: string) => void
}

interface PlanCamera {
  zoom(factor: number): void
  turn(degrees: number): void
  showWhole(): void
  showRoom(middle: Point): void
}

export default function Plan3D({ scene, floorId, theme, onOpen }: Props) {
  const camera = useRef<PlanCamera>(null)
  const here = scene.rooms.find(({ state }) => state === 'current')
  return (
    <>
      <Canvas
        className="plan-canvas"
        aria-hidden="true"
        flat
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: FIELD_OF_VIEW, near: 1, far: 2000 }}
      >
        <ambientLight intensity={1.9} />
        <directionalLight position={[-60, 120, 80]} intensity={1.7} />
        <Floor scene={scene} floorId={floorId} theme={theme} onOpen={onOpen} camera={camera} />
      </Canvas>
      <div className="plan-tools">
        <PlanTool label="Zoom in" icon="plus" onClick={() => camera.current?.zoom(1 / 1.5)} />
        <PlanTool label="Zoom out" icon="minus" onClick={() => camera.current?.zoom(1.5)} />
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

function Floor({ scene, floorId, theme, onOpen, camera }: Props & { camera: Ref<PlanCamera> }) {
  const hasFont = useLabelFont()
  const [isNear, setIsNear] = useState(false)
  const outline = useMemo(() => scene.rooms.flatMap(({ room }) => room.polygon), [floorId])
  const size = useMemo(() => {
    const { minX, minY, maxX, maxY } = boundsOf(outline)
    return Math.min(1, Math.max(maxX - minX, maxY - minY) / FULL_SIZE)
  }, [outline])
  return (
    <>
      {scene.rooms.map((room) => (
        <RoomBlock
          key={room.room.id}
          planRoom={room}
          theme={theme}
          size={size}
          hasLabel={hasFont && (isNear || room.room.kind === 'gallery' || room.state !== 'open')}
          onOpen={onOpen}
        />
      ))}
      {scene.routeLines.map((line, index) => (
        <RouteLine key={`route-${index}`} line={line} height={BASE_HEIGHT.gallery * size} colour={theme.ink} width={1.5} />
      ))}
      {scene.nextLines.map((line, index) => (
        <RouteLine key={`next-${index}`} line={line} height={BASE_HEIGHT.gallery * size} colour={theme.signal} width={4} />
      ))}
      <CameraControls scene={scene} outline={outline} size={size} ref={camera} onNearChange={setIsNear} />
    </>
  )
}

function RouteLine({ line, height, colour, width }: { line: Point[]; height: number; colour: string; width: number }) {
  const points = line.map((point) => at(point, height))
  return <Line points={points} color={colour} lineWidth={width} depthTest={false} renderOrder={1} raycast={() => null} />
}

interface RoomBlockProps {
  planRoom: PlanRoom
  theme: Theme
  /** 1 for a large museum, less for a small one. */
  size: number
  hasLabel: boolean
  onOpen: (roomId: string) => void
}

function RoomBlock({ planRoom, theme, size, hasLabel, onOpen }: RoomBlockProps) {
  const { room, state, middle } = planRoom
  const [isHovered, setIsHovered] = useState(false)
  const height = (BASE_HEIGHT[room.kind] + EXTRA_HEIGHT[state]) * size
  const [block, edges] = useMemo(() => {
    const geometry = new ExtrudeGeometry(new Shape(room.polygon.map(([x, y]) => new Vector2(x, y))), {
      depth: height,
      bevelEnabled: false,
    }).rotateX(-Math.PI / 2)
    return [geometry, new EdgesGeometry(geometry, 30)]
  }, [room, height])
  useEffect(
    () => () => {
      block.dispose()
      edges.dispose()
    },
    [block, edges],
  )

  const { fill, text } = coloursOf(room.kind, state, theme)
  const colour = useMemo(() => new Color(fill).lerp(new Color(theme.ink), isHovered ? 0.25 : 0), [fill, theme, isHovered])
  const label = state === 'visited' ? `✓ ${room.number}` : room.number
  const isMarked = state === 'current' || state === 'next'
  const labelSize = isMarked ? 9 * size : labelHeight(planRoom, 5.5)

  const open = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta <= TAP_PIXELS) onOpen(room.id)
  }

  return (
    <group>
      <mesh
        geometry={block}
        onClick={open}
        onPointerOver={(event) => {
          event.stopPropagation()
          if (event.pointerType === 'mouse') setIsHovered(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setIsHovered(false)
          document.body.style.cursor = ''
        }}
      >
        <meshLambertMaterial color={colour} />
      </mesh>
      <lineSegments geometry={edges} raycast={() => null}>
        <lineBasicMaterial color={theme.wallDeep} />
      </lineSegments>
      {hasLabel && (
        <Label
          text={label}
          colour={text}
          // It stands on the roof, so a taller room in front hides it.
          position={at(middle, height + labelSize / 2)}
          size={labelSize}
          isOnTop={isMarked}
        />
      )}
      {state === 'current' && <Pin position={at(middle, height + 9 * size)} size={size} colour={theme.ink} />}
    </group>
  )
}

function coloursOf(kind: PlanRoom['room']['kind'], state: PlanRoom['state'], theme: Theme) {
  if (state === 'current') return { fill: theme.ink, text: theme.wallDeep }
  if (state === 'next') return { fill: theme.signal, text: theme.wallDeep }
  if (state === 'visited') return { fill: theme.wall, text: theme.ink }
  return kind === 'gallery' ? { fill: theme.gallery, text: theme.wallDeep } : { fill: theme.passage, text: theme.ink }
}

interface LabelProps {
  text: string
  colour: string
  position: [number, number, number]
  size: number
  isOnTop: boolean
}

function Label({ text, colour, position, size, isOnTop }: LabelProps) {
  const { texture, aspect } = useMemo(() => labelTexture(text, colour), [text, colour])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={position} scale={[size * aspect, size, 1]} renderOrder={2} raycast={() => null}>
      <spriteMaterial map={texture} depthTest={!isOnTop} depthWrite={false} transparent />
    </sprite>
  )
}

function Pin({ position, size, colour }: { position: [number, number, number]; size: number; colour: string }) {
  return (
    <group position={position} scale={size}>
      <mesh position={[0, 6, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
        <coneGeometry args={[3, 9, 24]} />
        <meshLambertMaterial color={colour} />
      </mesh>
      <mesh position={[0, 12, 0]} raycast={() => null}>
        <sphereGeometry args={[4, 24, 16]} />
        <meshLambertMaterial color={colour} />
      </mesh>
    </group>
  )
}

interface CameraControlsProps {
  scene: PlanScene
  outline: Point[]
  size: number
  ref: Ref<PlanCamera>
  onNearChange: (isNear: boolean) => void
}

type CameraView = { position: Vector3; target: Vector3 }

function CameraControls({ scene, outline, size: planSize, ref, onNearChange }: CameraControlsProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<CameraView>(undefined)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const bounds = useMemo(() => boundsOf(outline), [outline])
  const here = scene.rooms.find(({ state }) => state === 'current')?.middle

  const wholeView = useCallback(
    (direction: Vector3): CameraView => {
      const floor = outline.map((point) => new Vector3(...at(point, 0)))
      const target = centreSeenFrom(floor, direction)
      const roofs = outline.map((point) => new Vector3(...at(point, BASE_HEIGHT.gallery * planSize)))
      const points = [...floor, ...roofs].map((point) => point.sub(target))
      const distance = fitDistance(points, direction, FIELD_OF_VIEW, size.width / size.height)
      return { target, position: direction.clone().multiplyScalar(distance * 1.06).add(target) }
    },
    [outline, planSize, size.width, size.height],
  )

  const firstDirection = useMemo(() => {
    const distance = (direction: Vector3) => {
      const { position, target } = wholeView(direction)
      return position.distanceTo(target)
    }
    return FIRST_DIRECTIONS.toSorted((a, b) => distance(a) - distance(b))[0]
  }, [wholeView])

  const roomView = useCallback(
    (direction: Vector3, [x, y]: Point): CameraView => {
      const whole = wholeView(direction)
      const target = new Vector3(x, 0, -y)
      return { target, position: whole.position.sub(whole.target).multiplyScalar(0.45).add(target) }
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

  // A new floor, or a new size of the screen: show it from the start, on the visitor if they are there.
  useEffect(() => {
    goal.current = undefined
    apply(here ? roomView(firstDirection, here) : wholeView(firstDirection))
  }, [wholeView, roomView, firstDirection, here?.[0], here?.[1]])

  useFrame((_, delta) => {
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
      onStart={() => (goal.current = undefined)}
      onChange={() => {
        const { target } = controls.current!
        target.x = MathUtils.clamp(target.x, bounds.minX, bounds.maxX)
        target.z = MathUtils.clamp(target.z, -bounds.maxY, -bounds.minY)
        const metresOnScreen = 2 * camera.position.distanceTo(target) * Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2))
        onNearChange(size.height / metresOnScreen >= PASSAGE_LABEL_PIXELS_PER_METRE)
      }}
    />
  )
}
