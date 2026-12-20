import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ListenButton } from '../audio/ListenButton.tsx'
import { useCatalog } from '../catalog/CatalogContext.tsx'
import type { Artwork } from '../catalog/schema.ts'
import { textFor } from '../interest/interest.ts'
import { InterestChoice } from '../route/TripChoice.tsx'
import { Icon } from '../ui/Icon.tsx'
import { licenseUrl } from '../ui/license.ts'
import { fullRoomName, lifeOf } from '../ui/roomText.ts'
import { SizeFigure } from '../ui/SizeFigure.tsx'
import { useScreen } from '../ui/useScreen.ts'
import { ZoomDialog } from '../ui/ZoomDialog.tsx'
import { HungArtwork } from './HungArtwork.tsx'
import { useMuseumScreen } from './MuseumLayout.tsx'
import { NoPageInMuseum } from './NotFound.tsx'
import { Sources } from './Sources.tsx'

export function ArtworkScreen() {
  const { artworkId } = useParams()
  const artwork = useMuseumScreen().guide.artwork(artworkId)
  if (!artwork) return <NoPageInMuseum title={`There is no artwork ${artworkId} here`} />
  return <ArtworkPage key={artwork.id} artwork={artwork} />
}

function ArtworkPage({ artwork }: { artwork: Artwork }) {
  const catalog = useCatalog()
  const { guide, visit } = useMuseumScreen()
  const [zooming, setZooming] = useState(false)
  // The visitor can read the other stories here. The interest of the visit stays the same.
  const [chosen, setChosen] = useState(visit.interest)
  const interest = artwork.stories ? chosen : 'general'
  const { museum } = guide
  const { image } = artwork
  const room = guide.room(artwork.roomId)!
  const artist = guide.artistOf(artwork)
  const life = lifeOf(artist)
  const others = guide.artworksIn(room.id).filter(({ id }) => id !== artwork.id)
  const license = licenseUrl(image.license)
  const story = textFor(artwork, interest)
  const clip = guide.clipOf('artwork', artwork.id, interest)
  const src = catalog.imageUrl(museum.id, image.file)
  const facts = [
    ['Date', artwork.date],
    ['Technique', artwork.medium],
    ['Size', artwork.dimensions],
    ['Inventory', artwork.id],
  ].filter(([, value]) => value)
  useScreen(artwork.title)

  return (
    <main className="artwork">
      <button type="button" className="artwork-picture" onClick={() => setZooming(true)}>
        <img src={src} width={image.width} height={image.height} alt={image.alt} fetchPriority="high" />
        <span className="artwork-zoom">
          <Icon name="plus" /> Look closer
        </span>
      </button>

      <div className="artwork-text">
        <div className="label label-large">
          <h1 tabIndex={-1}>{artwork.title}</h1>
          {artwork.originalTitle.toLowerCase() !== artwork.title.toLowerCase() && <p className="label-original">{artwork.originalTitle}</p>}
          <p className="label-artist">
            {artist.name}
            {life && ` (${life})`}
          </p>
          <dl>
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <SizeFigure dimensions={artwork.dimensions} />
        </div>

        <p className="lead">{artwork.summary}</p>
        <div className="story">
          {artwork.stories && <InterestChoice title="Tell me about" value={interest} onChoose={setChosen} />}
          <ListenButton
            textId={`work:${artwork.id}:${interest}`}
            text={`${artwork.title}, by ${artist.name}. ${interest === 'general' ? `${artwork.summary} ` : ''}${story}`}
            clip={clip && { url: catalog.audioUrl(museum.id, clip.file), seconds: clip.seconds }}
          />
          <p className="prose">{story}</p>
        </div>

        <Link className="room-link" to={`/${museum.id}/room/${room.id}`}>
          <Icon name="door" />
          <span>
            <small>It is in</small> {fullRoomName(room)}
          </span>
        </Link>

        <section className="sources">
          <h2>Image</h2>
          <p>
            {image.credit}.{' '}
            {license ? (
              <a href={license} target="_blank" rel="noreferrer">
                {image.license}
              </a>
            ) : (
              image.license
            )}
            .{' '}
            <a href={image.sourceUrl} target="_blank" rel="noreferrer">
              Original file
            </a>
          </p>
        </section>
        <Sources sources={artwork.sources} />
      </div>

      {others.length > 0 && (
        <section className="artwork-others">
          <h2>In the same room</h2>
          <div className="hanging hanging-row">
            {others.map((other) => (
              <HungArtwork key={other.id} artwork={other} />
            ))}
          </div>
        </section>
      )}

      {zooming && <ZoomDialog src={src} alt={image.alt} image={image} onClose={() => setZooming(false)} />}
    </main>
  )
}
