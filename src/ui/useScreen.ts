import { useEffect } from 'react'

let previousPath: string | undefined

/** Names the page. After a navigation, moves the focus to the title, so a screen reader reads it. */
export function useScreen(title: string): void {
  useEffect(() => {
    document.title = title === 'Musea' ? title : `${title} · Musea`
    const { pathname } = window.location
    if (previousPath !== undefined && previousPath !== pathname) {
      document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
    }
    previousPath = pathname
  }, [title])
}
