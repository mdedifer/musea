/** A label on the screen, in pixels. `x` and `y` are its top left corner. */
export interface LabelBox {
  x: number
  y: number
  width: number
  height: number
}

const GAP = 2

/**
 * Chooses the labels that fit without touching, the most important first.
 * Each label has its sizes from the best to the smallest. The result is the size to show, or -1 for none.
 */
export function placeLabels(labels: LabelBox[][]): number[] {
  const placed: LabelBox[] = []
  return labels.map((sizes) => {
    const index = sizes.findIndex((box) => placed.every((other) => !touches(box, other)))
    if (index >= 0) placed.push(sizes[index])
    return index
  })
}

function touches(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP
}
