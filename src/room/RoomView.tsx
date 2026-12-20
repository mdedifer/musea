import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import type { Artwork, Room } from '../catalog/schema.ts'
import { Icon } from '../ui/Icon.tsx'
import { hasWebGL, SceneBoundary } from '../ui/scene3d.tsx'
import type { Theme } from '../ui/theme.ts'
import { hang } from './hang.ts'

// Shares three.js with the plan. The texts of the room do not wait for it.
const Room3D = lazy(() => import('./Room3D.tsx'))

interface Props {
  guide: Guide
  room: Room
  artworks: Artwork[]
  theme: Theme
}

/** The room in 3D. Without 3D it shows nothing: the same artworks are in the list of the screen. */
export function RoomView({ guide, room, artworks, theme }: Props) {
  const catalog = useCatalog()
  const navigate = useNavigate()
  const { museum } = guide
  const [focus, setFocus] = useState<number>()
  const [failed, setFailed] = useState(false)
  const hung = useMemo(() => hang(room.polygon, artworks), [room, artworks])
  if (!hasWebGL() || failed) return null

  // The whole room is one more place, before the first artwork.
  const places = artworks.length + 1
  const go = (step: number) => {
    const next = ((focus === undefined ? 0 : focus + 1) + step + places) % places
    setFocus(next === 0 ? undefined : next - 1)
  }
  const artwork = focus === undefined ? undefined : artworks[focus]
  return (
    <section className="room-view" aria-label="The room in 3D">
      <div className="room-stage">
        <SceneBoundary fallback={null} onFail={() => setFailed(true)}>
          <Suspense fallback={null}>
            <Room3D
              outline={room.polygon}
              hung={hung}
              focus={focus}
              theme={theme}
              imageUrl={(file, size) => catalog.imageUrl(museum.id, file, size)}
              onOpen={(artworkId) => void navigate(`/${museum.id}/work/${artworkId}`)}
            />
          </Suspense>
        </SceneBoundary>
      </div>
      <div className="room-steps">
        <button type="button" className="icon-button" aria-label="Previous artwork" onClick={() => go(-1)}>
          <Icon name="back" />
        </button>
        <p role="status">
          {artwork ? (
            <Link to={`/${museum.id}/work/${artwork.id}`}>
              <b>{artwork.title}</b>
              <small>{guide.artistOf(artwork).name}. Open its story</small>
            </Link>
          ) : (
            <span>
              <b>Walk around the room</b>
              <small>Real sizes. Their place on the wall is approximate.</small>
            </span>
          )}
        </p>
        <button type="button" className="icon-button" aria-label="Next artwork" onClick={() => go(1)}>
          <Icon name="forward" />
        </button>
      </div>
    </section>
  )
}
