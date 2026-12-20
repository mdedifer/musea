import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useMatch, useOutletContext, useParams } from 'react-router'
import { useGuide } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import { SearchDialog } from '../search/SearchDialog.tsx'
import { Icon } from '../ui/Icon.tsx'
import { LoadError } from '../ui/Message.tsx'
import { doorName } from '../ui/roomText.ts'
import { themeFrom } from '../ui/theme.ts'
import { themeStyle } from '../ui/themeStyle.ts'
import { useVisit, type VisitControls } from '../visit/useVisit.ts'
import { VisitBar } from '../visit/VisitBar.tsx'
import { NoPage } from './NotFound.tsx'

interface MuseumScreenContext extends VisitControls {
  guide: Guide
  openSearch: () => void
}

export function useMuseumScreen(): MuseumScreenContext {
  return useOutletContext<MuseumScreenContext>()
}

export function MuseumLayout() {
  const { museumId } = useParams()
  const guide = useGuide(museumId!)
  if (guide.status === 'loading') {
    return (
      <p className="opening" role="status">
        Opening the museum…
      </p>
    )
  }
  if (guide.status === 'error') return <LoadError what="The museum" retry={guide.retry} />
  if (!guide.data) return <NoPage title="We do not have this museum" />
  return <MuseumFrame guide={guide.data} />
}

function MuseumFrame({ guide }: { guide: Guide }) {
  const { museum } = guide
  const [searching, setSearching] = useState(false)
  const visit = useVisit(guide)
  const context = useMemo(() => ({ ...visit, guide, openSearch: () => setSearching(true) }), [visit, guide])
  const back = useWayBack(guide)
  useBrowserColour(themeFrom(museum.accentColor).wall)

  return (
    <div className="museum" style={themeStyle(museum.accentColor)}>
      <header className="museum-head">
        <Link className="museum-back" to={back.to} viewTransition>
          <Icon name="back" /> {back.label}
        </Link>
        <button type="button" className="icon-button" aria-label="Search" onClick={() => setSearching(true)}>
          <Icon name="search" />
        </button>
      </header>
      <Outlet context={context} />
      <footer className="museum-foot">
        <p>{museum.planNotice}</p>
      </footer>
      <VisitBar guide={guide} visit={visit.visit} progress={visit.progress} />
      {searching && <SearchDialog guide={guide} onClose={() => setSearching(false)} />}
    </div>
  )
}

/** One level up: artwork, room, museum, list of museums. */
function useWayBack(guide: Guide): { to: string; label: string } {
  const { museum } = guide
  const atMuseum = useMatch('/:museumId')
  const atWork = useMatch('/:museumId/work/:artworkId')
  const room = guide.room(guide.artwork(atWork?.params.artworkId)?.roomId)
  if (atMuseum) return { to: '/', label: 'Museums' }
  if (room) return { to: `/${museum.id}/room/${room.id}`, label: doorName(room) }
  return { to: `/${museum.id}`, label: `${museum.name} plan` }
}

/** Paints the browser bar and the overscroll area with the wall. */
function useBrowserColour(colour: string): void {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const previous = meta?.content
    if (meta) meta.content = colour
    document.documentElement.style.backgroundColor = colour
    return () => {
      if (meta && previous) meta.content = previous
      document.documentElement.style.backgroundColor = ''
    }
  }, [colour])
}
