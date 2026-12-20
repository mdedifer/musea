/**
 * The path that opened the app from outside: a QR code or a link.
 * A reload or the back button is not an arrival.
 */
function arrivalPath(): string | undefined {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  return navigation?.type === 'navigate' ? window.location.pathname.replace(/\/$/, '') : undefined
}

let pending = arrivalPath()

/** True once, and only for the screen that the visitor arrived at. */
export function takeArrival(path: string): boolean {
  if (pending !== path.replace(/\/$/, '')) return false
  pending = undefined
  return true
}
