import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import type { Route } from '../route/planRoute.ts'
import { Icon, type IconName } from '../ui/Icon.tsx'
import { groundTheme, planTones } from '../ui/theme.ts'
import type { Progress, Visit } from '../visit/visit.ts'
import { FlatPlan } from './FlatPlan.tsx'
import { sceneOf, type PlanScene } from './planScene.ts'

// three.js is most of the code of the app. It loads only here, after the texts.
const Plan3D = lazy(() => import('./Plan3D.tsx'))

interface Props {
  guide: Guide
  floorId: string
  onFloorChange: (floorId: string) => void
  visit: Visit
  /** The active route, or the one that the visitor is choosing. */
  route: Route | undefined
  progress: Progress | undefined
}

export function Plan({ guide, floorId, onFloorChange, visit, route, progress }: Props) {
  const { museum } = guide
  const navigate = useNavigate()
  const catalog = useCatalog()
  const [can3D] = useState(hasWebGL)
  const [wants3D, setWants3D] = useState(true)
  const [failed, setFailed] = useState(false)
  const shows3D = can3D && wants3D && !failed
  const scene = useMemo(() => sceneOf(guide, floorId, visit, route, progress), [guide, floorId, visit, route, progress])
  const theme = useMemo(() => groundTheme(museum.accentColor), [museum])
  const open = (roomId: string) => void navigate(`/${museum.id}/room/${roomId}`)
  const flat = <FlatPlan scene={scene} onOpen={open} />

  return (
    <section className="plan" id="plan" aria-label="Plan">
      <div className="plan-view">
        {shows3D ? (
          <PlanBoundary fallback={flat} onFail={() => setFailed(true)}>
            <Suspense fallback={flat}>
              <Plan3D
                key={museum.id}
                scene={scene}
                floorId={floorId}
                theme={theme}
                imageUrl={(file) => catalog.imageUrl(museum.id, file, 'small')}
                onOpenRoom={open}
                onOpenArtwork={(artworkId) => void navigate(`/${museum.id}/work/${artworkId}`)}
              />
            </Suspense>
          </PlanBoundary>
        ) : (
          flat
        )}
        {can3D && !failed && (
          <button type="button" className="plan-mode" onClick={() => setWants3D(!wants3D)}>
            {wants3D ? 'Flat plan' : '3D plan'}
          </button>
        )}
      </div>
      <FloorSwitch guide={guide} floorId={floorId} onChange={onFloorChange} visit={visit} progress={progress} />
      <Legend scene={scene} />
      {failed && <p role="status">The 3D plan could not start on this device. The flat plan has the same rooms.</p>}
    </section>
  )
}

function FloorSwitch(props: {
  guide: Guide
  floorId: string
  onChange: (floorId: string) => void
  visit: Visit
  progress: Progress | undefined
}) {
  const { guide, floorId, onChange, visit, progress } = props
  const hereFloor = guide.room(visit.currentRoomId)?.floorId
  const nextFloor = guide.room(progress?.next?.stop.roomId)?.floorId
  return (
    <div className="floors" role="group" aria-label="Floor">
      {guide.museum.floors.map((floor) => (
        <button key={floor.id} type="button" aria-pressed={floor.id === floorId} onClick={() => onChange(floor.id)}>
          {floor.name}
          {(floor.id === hereFloor || floor.id === nextFloor) && (
            <small>{floor.id === hereFloor ? 'You are here' : 'Next stop'}</small>
          )}
        </button>
      ))}
    </div>
  )
}

/** What the colours and the signs of this floor mean. */
function Legend({ scene: { rooms, routeLines } }: { scene: PlanScene }) {
  const collections = new Map(rooms.flatMap(({ collection }) => (collection ? [[collection.id, collection]] : [])))
  const marks = new Set(rooms.map(({ mark }) => mark))
  const signs: [IconName, string][] = [
    ...(marks.has('entrance') ? [['door', 'Entrance'] as [IconName, string]] : []),
    ...(marks.has('stairs') ? [['stairs', 'Stairs'] as [IconName, string]] : []),
    ...(marks.has('lift') ? [['lift', 'Lift'] as [IconName, string]] : []),
  ]
  return (
    <ul className="legend" aria-label="Colours and signs of the plan">
      {[...collections.values()].map(({ id, name, color }) => (
        <li key={id}>
          <i style={{ background: planTones(color).lit }} /> {name}
        </li>
      ))}
      <li>
        <i data-swatch="dim" /> Darker: no guide yet
      </li>
      {routeLines.length > 0 && (
        <li>
          <i data-swatch="route" /> Your route
        </li>
      )}
      {signs.map(([icon, text]) => (
        <li key={icon}>
          <Icon name={icon} /> {text}
        </li>
      ))}
    </ul>
  )
}

function hasWebGL(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}

/** The plan code can fail to download or to start. The flat plan takes its place. */
class PlanBoundary extends Component<{ fallback: ReactNode; onFail: () => void; children: ReactNode }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: Error) {
    console.error('The 3D plan failed', error)
    this.props.onFail()
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
