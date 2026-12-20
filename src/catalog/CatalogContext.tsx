import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { Guide } from './guide.ts'
import type { CatalogRepository } from './repository.ts'
import type { MuseumInfo } from './schema.ts'

const CatalogContext = createContext<CatalogRepository | null>(null)

export function CatalogProvider({ catalog, children }: { catalog: CatalogRepository; children: ReactNode }) {
  return <CatalogContext value={catalog}>{children}</CatalogContext>
}

export function useCatalog(): CatalogRepository {
  const catalog = useContext(CatalogContext)
  if (!catalog) throw new Error('CatalogProvider is missing')
  return catalog
}

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; retry: () => void }

const knownMuseums = new WeakMap<CatalogRepository, MuseumInfo[]>()

/**
 * The page preloads the index of museums. With it in hand before the first render, the welcome is in the first paint,
 * with no "Opening the museum" before it.
 */
export async function primeMuseums(catalog: CatalogRepository): Promise<void> {
  try {
    knownMuseums.set(catalog, await catalog.listMuseums())
  } catch {
    // The screens load it again and say so.
  }
}

export function useMuseums(): Loaded<MuseumInfo[]> {
  const catalog = useCatalog()
  return useLoaded(
    useCallback(() => catalog.listMuseums(), [catalog]),
    knownMuseums.get(catalog),
  )
}

/** `data` is null when the museum does not exist. */
export function useGuide(museumId: string): Loaded<Guide | null> {
  const catalog = useCatalog()
  return useLoaded(
    useCallback(async () => {
      const museum = await catalog.getMuseum(museumId)
      return museum && new Guide(museum)
    }, [catalog, museumId]),
  )
}

function useLoaded<T>(load: () => Promise<T>, known?: T): Loaded<T> {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Loaded<T>>(known === undefined ? { status: 'loading' } : { status: 'ready', data: known })

  useEffect(() => {
    if (attempt === 0 && known !== undefined) return
    let current = true
    setResult({ status: 'loading' })
    load().then(
      (data) => current && setResult({ status: 'ready', data }),
      (error: unknown) => {
        console.error('The catalogue did not load', error)
        if (current) setResult({ status: 'error', retry: () => setAttempt((count) => count + 1) })
      },
    )
    return () => {
      current = false
    }
  }, [load, attempt, known])

  return result
}
