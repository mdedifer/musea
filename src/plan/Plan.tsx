import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import type { Route } from '../route/planRoute.ts'
import { themeFrom } from '../ui/theme.ts'
import type { Progress, Visit } from '../visit/visit.ts'
import { FlatPlan } from './FlatPlan.tsx'
import { sceneOf } from './planScene.ts'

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
  const [can3D] = useState(hasWebGL)
  const [wants3D, setWants3D] = useState(true)
  const [failed, setFailed] = useState(false)
  const shows3D = can3D && wants3D && !failed
  const scene = useMemo(() => sceneOf(guide, floorId, visit, route, progress), [guide, floorId, visit, route, progress])
  const theme = useMemo(() => themeFrom(museum.accentColor), [museum])
  const open = (roomId: string) => void navigate(`/${museum.id}/room/${roomId}`)
  const flat = <FlatPlan scene={scene} onOpen={open} />

  return (
    <section className="plan" aria-label="Plan">
      <div className="plan-view">
        {shows3D ? (
          <PlanBoundary fallback={flat} onFail={() => setFailed(true)}>
            <Suspense fallback={flat}>
              <Plan3D key={museum.id} scene={scene} floorId={floorId} theme={theme} onOpen={open} />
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
      <Legend hasVisit={visit.currentRoomId !== null} hasRoute={route !== undefined && route.stops.length > 0} />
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

function Legend({ hasVisit, hasRoute }: { hasVisit: boolean; hasRoute: boolean }) {
  const entries = [
    ...(hasVisit ? [['current', 'You are here']] : []),
    ...(hasRoute && hasVisit ? [['next', 'Next stop']] : []),
    ...(hasVisit ? [['visited', 'Visited']] : []),
    ['gallery', 'Room with a guide'],
    ['passage', 'Other rooms'],
  ]
  return (
    <ul className="legend" aria-label="Colours of the plan">
      {entries.map(([name, text]) => (
        <li key={name}>
          <i data-swatch={name} /> {text}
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
