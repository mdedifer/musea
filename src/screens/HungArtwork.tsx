import { Link, useViewTransitionState } from 'react-router'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Artwork } from '../catalog/schema.ts'
import { useMuseumScreen } from './MuseumLayout.tsx'

/** An artwork on the wall of its room, with its label. The picture travels to the artwork screen. */
export function HungArtwork({ artwork, onRoute }: { artwork: Artwork; onRoute?: boolean }) {
  const catalog = useCatalog()
  const { guide } = useMuseumScreen()
  const to = `/${guide.museum.id}/work/${artwork.id}`
  const isOpening = useViewTransitionState(to)
  const { image } = artwork

  return (
    <Link className="hung" to={to} viewTransition>
      <img
        src={catalog.imageUrl(guide.museum.id, image.file, 'small')}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading="lazy"
        style={{ viewTransitionName: isOpening ? 'artwork' : undefined }}
      />
      <span className="label">
        <strong>{artwork.title}</strong>
        <span>
          {guide.artistOf(artwork).name}, {artwork.date}
        </span>
        {onRoute && <span className="label-route">On your route</span>}
      </span>
    </Link>
  )
}
