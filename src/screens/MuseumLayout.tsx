import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router'
import { useGuide, useMuseums } from '../catalog/CatalogContext.tsx'
import type { Guide } from '../catalog/guide.ts'
import { Scanner } from '../scan/Scanner.tsx'
import { SearchDialog } from '../search/SearchDialog.tsx'
import { Icon } from '../ui/Icon.tsx'
import { LoadError } from '../ui/Message.tsx'
import { doorName } from '../ui/roomText.ts'
import { groundTheme, paintedTheme, type Theme } from '../ui/theme.ts'
import { themeStyle } from '../ui/themeStyle.ts'
import { EndRouteDialog } from '../visit/EndRouteDialog.tsx'
import { hasSavedRoute, useVisit, type VisitControls } from '../visit/useVisit.ts'
import { VisitBar } from '../visit/VisitBar.tsx'
import { NoPage } from './NotFound.tsx'
import { Welcome, WelcomeFrame } from './Welcome.tsx'

interface MuseumScreenContext extends VisitControls {
  guide: Guide
  /** The colours of the walls on this screen. */
  theme: Theme
  openSearch: () => void
  /** Asks the visitor before the route ends. */
  askToEnd: () => void
  openScan: () => void
}

export function useMuseumScreen(): MuseumScreenContext {
  return useOutletContext<MuseumScreenContext>()
}

export function MuseumLayout() {
  const { museumId } = useParams()
  const guide = useGuide(museumId!)
  // The scanner opens from the welcome before the museum arrives, and stays open when it does.
  const [scanning, setScanning] = useState(false)
  const openScan = useCallback(() => setScanning(true), [])
  const ready = guide.status === 'ready' ? (guide.data ?? undefined) : undefined
  let screen
  if (guide.status === 'loading') screen = <OpeningScreen museumId={museumId!} onScan={openScan} />
  else if (guide.status === 'error') screen = <LoadError what="The museum" retry={guide.retry} />
  else if (!guide.data) screen = <NoPage title="We do not have this museum" />
  else screen = <MuseumFrame guide={guide.data} openScan={openScan} />
  return (
    <>
      {screen}
      {scanning && <Scanner museumId={museumId!} guide={ready} onClose={() => setScanning(false)} />}
    </>
  )
}

/** The museum file is large. The welcome only needs the index, so it comes first, with its three ways in. */
function OpeningScreen({ museumId, onScan }: { museumId: string; onScan: () => void }) {
  const museums = useMuseums()
  const atMuseum = useMatch('/:museumId')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const museum = museums.status === 'ready' && museums.data.find(({ id }) => id === museumId)
  if (atMuseum && museum) {
    return (
      <div className="museum" style={themeStyle(groundTheme(museum.accentColor))}>
        {/* The same header as the guide, so the title does not move when the guide arrives. */}
        <header className="museum-head">
          <p className="signature">Musea</p>
          <span className="icon-button" aria-hidden="true" />
        </header>
        <main>
          {/* A question of the tour needs the museum. */}
          {params.has('tour') ? (
            <WelcomeFrame museum={museum} />
          ) : (
            <Welcome museum={museum} hasRoute={hasSavedRoute(museumId)} onTour={() => void navigate({ search: '?tour=time' })} onScan={onScan} />
          )}
        </main>
      </div>
    )
  }
  return (
    <p className="opening" role="status">
      Opening the museum…
    </p>
  )
}

function MuseumFrame({ guide, openScan }: { guide: Guide; openScan: () => void }) {
  const { museum } = guide
  const [searching, setSearching] = useState(false)
  const [ending, setEnding] = useState(false)
  const navigate = useNavigate()
  const atMuseum = useMatch('/:museumId')
  const visit = useVisit(guide)
  const back = useWayBack(guide)
  const theme = useWalls(guide)
  const context = useMemo(
    () => ({ ...visit, guide, theme, openScan, openSearch: () => setSearching(true), askToEnd: () => setEnding(true) }),
    [visit, guide, theme, openScan],
  )
  useBrowserColour(theme.wall)

  return (
    <div className="museum" style={themeStyle(theme)}>
      <header className="museum-head">
        {back ? (
          <Link className="museum-back" to={back.to} viewTransition>
            <Icon name="back" /> {back.label}
          </Link>
        ) : (
          <p className="signature">Musea</p>
        )}
        <button type="button" className="icon-button" aria-label="Search" onClick={() => setSearching(true)}>
          <Icon name="search" />
        </button>
      </header>
      <Outlet context={context} />
      <footer className="museum-foot">
        <p>{museum.planNotice}</p>
      </footer>
      <VisitBar
        guide={guide}
        visit={visit.visit}
        progress={visit.progress}
        onEnter={(roomId) => {
          visit.enter(roomId)
          window.scrollTo({ top: 0 })
        }}
        onEnd={() => setEnding(true)}
      />
      {ending && visit.progress && (
        <EndRouteDialog
          progress={visit.progress}
          onChooseAnother={() => {
            setEnding(false)
            visit.end()
            void navigate(`/${museum.id}?tour=time`)
            window.scrollTo({ top: 0 })
          }}
          onGoFree={() => {
            setEnding(false)
            visit.end()
            // The welcome comes back over the plan, so the visitor must not lose the plan.
            if (atMuseum) void navigate(`/${museum.id}#plan`)
          }}
          onClose={() => setEnding(false)}
        />
      )}
      {searching && <SearchDialog guide={guide} onClose={() => setSearching(false)} />}
    </div>
  )
}

/** Each collection paints its rooms, as on the plan. The rest of the museum is a dark ground. */
function useWalls(guide: Guide) {
  const atRoom = useMatch('/:museumId/room/:roomId')
  const atWork = useMatch('/:museumId/work/:artworkId')
  const room = guide.room(atRoom?.params.roomId ?? guide.artwork(atWork?.params.artworkId)?.roomId)
  const colour = room && guide.collectionOf(room)?.color
  return useMemo(() => (colour ? paintedTheme(colour) : groundTheme(guide.museum.accentColor)), [colour, guide])
}

/** One level up: artwork, room, plan. The museum is the first screen. */
function useWayBack(guide: Guide): { to: string; label: string } | undefined {
  const { museum } = guide
  const atMuseum = useMatch('/:museumId')
  const atWork = useMatch('/:museumId/work/:artworkId')
  const room = guide.room(guide.artwork(atWork?.params.artworkId)?.roomId)
  if (atMuseum) return undefined
  if (room) return { to: `/${museum.id}/room/${room.id}`, label: doorName(room) }
  // The plan is under the welcome.
  return { to: `/${museum.id}#plan`, label: 'Plan' }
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
