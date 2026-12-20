export interface View {
  scale: number
  /** Offset of the image centre from the screen centre, in pixels. */
  x: number
  y: number
}

export type Size = { width: number; height: number }

export const MAX_SCALE = 6
export const wholeImage: View = { scale: 1, x: 0, y: 0 }

/** Size of the image at scale 1: as large as possible without a crop. */
export function fitInside(image: Size, screen: Size): Size {
  const ratio = Math.min(screen.width / image.width, screen.height / image.height)
  return { width: image.width * ratio, height: image.height * ratio }
}

/** Zooms around a point, which stays still. The point counts from the screen centre. */
export function zoomAt(view: View, factor: number, point: { x: number; y: number }): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * factor))
  const change = scale / view.scale
  return { scale, x: point.x - (point.x - view.x) * change, y: point.y - (point.y - view.y) * change }
}

/** Stops the edge of the image at the edge of the screen. */
export function keepOnScreen(view: View, fitted: Size, screen: Size): View {
  const clamp = (value: number, size: number, available: number) => {
    const max = Math.max(0, (size * view.scale - available) / 2)
    return max === 0 ? 0 : Math.min(max, Math.max(-max, value))
  }
  return {
    scale: view.scale,
    x: clamp(view.x, fitted.width, screen.width),
    y: clamp(view.y, fitted.height, screen.height),
  }
}
