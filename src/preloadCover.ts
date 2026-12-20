/** The picture that the welcome of the Prado shows to a visitor who has not chosen an interest. tests/cover.test.ts checks it. */
export const FIRST_COVER = '/museums/prado/images/P001174.jpg'

/**
 * The welcome waits for the museum file before it shows its cover. On the welcome, the picture starts with the code.
 * Earlier, in the page, it would take the bandwidth of the code and delay the title.
 */
export function preloadCover(): void {
  if (!/^\/(prado\/?)?$/.test(location.pathname)) return
  try {
    const visit = JSON.parse(localStorage.getItem('musea:visit:prado') ?? '{}') as { interest?: string }
    if (visit.interest && visit.interest !== 'general') return
  } catch {
    // Without the storage, the visitor has not chosen an interest.
  }
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.href = FIRST_COVER
  link.fetchPriority = 'high'
  document.head.append(link)
}
