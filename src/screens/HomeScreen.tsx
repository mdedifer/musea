import { Link } from 'react-router'
import { useCatalog, useGuide, useMuseums } from '../catalog/CatalogContext.tsx'
import type { MuseumInfo } from '../catalog/schema.ts'
import { LoadError } from '../ui/Message.tsx'
import { themeStyle } from '../ui/themeStyle.ts'
import { useScreen } from '../ui/useScreen.ts'

export function HomeScreen() {
  useScreen('Musea')
  const museums = useMuseums()
  if (museums.status === 'error') return <LoadError what="The list of museums" retry={museums.retry} />

  return (
    <div className="lobby">
      <header className="lobby-head">
        <h1 tabIndex={-1}>Musea</h1>
        <p>Choose your museum. Get a route for the time you have, and the story of each room and artwork.</p>
        <p className="lobby-note">Nothing to install. No account.</p>
      </header>
      <main aria-label="Museums" aria-busy={museums.status === 'loading'}>
        {museums.status === 'ready' && museums.data.map((museum) => <MuseumDoor key={museum.id} museum={museum} />)}
        {museums.status === 'ready' && museums.data.length === 0 && <p className="lobby-empty">No museum is open yet.</p>}
      </main>
      <footer className="lobby-foot">
        <p>Musea is a student project. It is not affiliated with the museums it shows.</p>
      </footer>
    </div>
  )
}

/** The text comes first. The picture needs the whole museum file, so it arrives later in its own space. */
function MuseumDoor({ museum }: { museum: MuseumInfo }) {
  const catalog = useCatalog()
  const guide = useGuide(museum.id)
  const cover = guide.status === 'ready' ? guide.data?.cover : undefined

  return (
    <Link className="museum-door" to={`/${museum.id}`} style={themeStyle(museum.accentColor)} viewTransition>
      <span className="museum-door-text">
        <span className="museum-door-name">{museum.name}</span>
        <span>
          {museum.city}, {museum.country}
        </span>
        <span>{museum.tagline}</span>
      </span>
      <span className="museum-door-picture">
        {cover && <img src={catalog.imageUrl(museum.id, cover.image.file)} alt={`${cover.title}. ${cover.image.alt}`} />}
      </span>
      <span className="button button-main">Enter</span>
    </Link>
  )
}
