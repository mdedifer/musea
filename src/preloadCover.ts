import { JsonCatalogRepository } from './catalog/repository.ts'

/** The file of the first cover of each museum, from the build (scripts/first-covers.ts). */
declare const __FIRST_COVERS__: Record<string, string>

/** The picture of the welcome at this address, unless the visitor chose an interest, which has its own. */
export function coverToPreload(
  path: string,
  covers: Record<string, string>,
  storage: Pick<Storage, 'getItem'>,
  catalog = new JsonCatalogRepository(),
): string | undefined {
  const ids = Object.keys(covers)
  // The address of the site opens the museum when there is only one.
  const museumId = path === '/' ? (ids.length === 1 ? ids[0] : undefined) : path.match(/^\/([^/]+)\/?$/)?.[1]
  if (!museumId || !covers[museumId]) return undefined
  try {
    const visit = JSON.parse(storage.getItem(`musea:visit:${museumId}`) ?? '{}') as { interest?: string }
    if (visit.interest && visit.interest !== 'general') return undefined
  } catch {
    // Without the storage, the visitor has not chosen an interest.
  }
  return catalog.imageUrl(museumId, covers[museumId])
}

/**
 * The welcome waits for the museum file before it shows its cover. On the welcome, the picture starts with the code.
 * Earlier, in the page, it would take the bandwidth of the code and delay the title.
 */
export function preloadCover(): void {
  const href = coverToPreload(location.pathname, __FIRST_COVERS__, localStorage)
  if (!href) return
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.href = href
  link.fetchPriority = 'high'
  document.head.append(link)
}
