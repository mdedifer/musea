/**
 * The path that opened the app from outside: a QR code or a link. The scanner inside the guide counts the same (arrivedAt).
 * A reload or the back button is not an arrival.
 */
function arrivalPath(): string | undefined {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  return navigation?.type === 'navigate' ? window.location.pathname.replace(/\/$/, '') : undefined
}

let pending = arrivalPath()

/**
 * A room reached with the scanner of the guide, by its code or its number: the visitor is at its door,
 * as with the camera of the phone. A link inside the guide is not an arrival.
 */
export function arrivedAt(path: string): void {
  pending = path.split(/[?#]/)[0].replace(/\/$/, '')
}

/** True once, and only for the screen that the visitor arrived at. */
export function takeArrival(path: string): boolean {
  if (pending !== path.replace(/\/$/, '')) return false
  pending = undefined
  return true
}
