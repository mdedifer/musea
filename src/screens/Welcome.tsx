import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import type { Artwork, MuseumInfo } from '../catalog/schema.ts'
import { Icon } from '../ui/Icon.tsx'

interface Props {
  museum: MuseumInfo
  /** It comes with the museum file; the rest of the welcome does not wait for it. */
  cover?: ReactNode
  hasRoute: boolean
  onTour: () => void
  onScan: () => void
}

/** The first screen of a museum: its name over an artwork, and three ways in. Nothing to choose yet. */
export function Welcome({ museum, cover, hasRoute, onTour, onScan }: Props) {
  return (
    <WelcomeFrame museum={museum} cover={cover} hasBar={hasRoute}>
      <div className="welcome-actions">
        {hasRoute ? (
          // Through the router, which also keeps the scroll of each screen.
          <Link className="button button-main" to="#plan">
            Continue my route
          </Link>
        ) : (
          <button type="button" className="button button-main" onClick={onTour}>
            Start a guided tour
          </button>
        )}
        <div className="welcome-others">
          {hasRoute ? (
            <button type="button" className="button" onClick={onTour}>
              New tour
            </button>
          ) : (
            <Link className="button" to="#plan">
              <Icon name="map" /> See the plan
            </Link>
          )}
          <button type="button" className="button" onClick={onScan}>
            <Icon name="qr" /> Scan a QR code
          </button>
        </div>
      </div>
    </WelcomeFrame>
  )
}

/** Its text only needs the index of museums, so it is on the screen while the museum loads. */
export function WelcomeFrame(props: { museum: MuseumInfo; cover?: ReactNode; hasBar?: boolean; children?: ReactNode }) {
  const { museum, cover, hasBar = false, children } = props
  return (
    // With a route, the bar of the visit is over the bottom of the screen.
    <section className="welcome" aria-labelledby="museum-name" data-bar={hasBar}>
      {cover}
      <div className="welcome-panel">
        <h1 id="museum-name" tabIndex={-1}>
          {museum.name}
        </h1>
        <p className="welcome-tagline">Audio guide by Musea</p>
        {children ?? <div className="welcome-wait" role="status">Opening the museum…</div>}
        <p className="welcome-note">Student project, not affiliated with the museum.</p>
      </div>
    </section>
  )
}

export function Cover({ guide, artwork }: { guide: Guide; artwork: Artwork }) {
  const catalog = useCatalog()
  const { image } = artwork
  return (
    <figure className="cover">
      <img
        key={artwork.id}
        src={catalog.imageUrl(guide.museum.id, image.file)}
        alt={image.alt}
        width={image.width}
        height={image.height}
        fetchPriority="high"
      />
      <figcaption>
        <b>{artwork.title}</b> {guide.artistOf(artwork).name}
      </figcaption>
    </figure>
  )
}

/** The picture that the welcome and the tour show: one of the route when the visitor chose it, or the cover of the interest. */
export function useCover(guide: Guide, interest: Parameters<Guide['coverFor']>[0], artworks: Artwork[]) {
  const [chosenId, setChosenId] = useState<string>()
  const cover = artworks.find(({ id }) => id === chosenId) ?? guide.coverFor(interest)
  return { cover, choose: setChosenId }
}
