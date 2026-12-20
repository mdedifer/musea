import { useEffect } from 'react'
import { Link, useRouteError } from 'react-router'
import { Message } from '../ui/Message.tsx'
import { useMuseumScreen } from './MuseumLayout.tsx'

export function NoPage({ title = 'This page does not exist' }: { title?: string }) {
  return (
    <Message title={title}>
      <p>The address may have a mistake.</p>
      <Link className="button button-main" to="/">
        Go to the start
      </Link>
    </Message>
  )
}

export function NoPageInMuseum({ title = 'This page does not exist' }: { title?: string }) {
  const { guide, openSearch } = useMuseumScreen()
  return (
    <Message title={title}>
      <p>The address may have a mistake, or {guide.museum.name} may have changed its rooms.</p>
      <div className="actions">
        <Link className="button button-main" to={`/${guide.museum.id}`}>
          Open the plan
        </Link>
        <button type="button" className="button" onClick={openSearch}>
          Search
        </button>
      </div>
    </Message>
  )
}

export function CrashScreen() {
  const error = useRouteError()
  useEffect(() => console.error('A screen failed', error), [error])
  return (
    <Message title="Something went wrong">
      <p>Load the page again. Your visit is safe on this phone.</p>
      <button type="button" className="button button-main" onClick={() => window.location.reload()}>
        Load again
      </button>
    </Message>
  )
}
