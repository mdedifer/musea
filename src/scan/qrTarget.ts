/** The address of the published guide, printed on its QR codes. */
export const GUIDE_ORIGIN = 'https://musea-guide.vercel.app'

export type QrTarget = { kind: 'guide'; path: string } | { kind: 'other'; site: string } | { kind: 'unknown' }

/**
 * Where a QR code leads. Only an address of this guide opens, inside the app: the visitor
 * pointed the camera at the museum, and another site could be anything.
 */
export function targetOf(text: string, origin: string): QrTarget {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return { kind: 'unknown' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { kind: 'unknown' }
  if (url.origin !== GUIDE_ORIGIN && url.origin !== origin) return { kind: 'other', site: url.host }
  return { kind: 'guide', path: `${url.pathname}${url.search}${url.hash}` }
}
