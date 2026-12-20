import type { ReactNode } from 'react'
import { useScreen } from './useScreen.ts'

/** A whole screen for what could not be shown: what happened and a way out. */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  useScreen(title)
  return (
    <main className="message">
      <h1 tabIndex={-1}>{title}</h1>
      {children}
    </main>
  )
}

export function LoadError({ what, retry }: { what: string; retry: () => void }) {
  return (
    <Message title={`${what} did not load`}>
      <p>Check your connection and try again. Your visit is safe on this phone.</p>
      <button type="button" className="button button-main" onClick={retry}>
        Try again
      </button>
    </Message>
  )
}
