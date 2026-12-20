/** A label on the screen, in pixels. `x` and `y` are its top left corner. */
export interface LabelBox {
  x: number
  y: number
  width: number
  height: number
}

export interface Label {
  /** The places for the words, from the best to the last one. */
  captions: LabelBox[]
  /** The places for a picture, when its words are there. */
  pictures?: (caption: LabelBox) => LabelBox[]
  /** Whether a place can be used. The places that cannot keep their index. */
  fits?: (box: LabelBox) => boolean
  picturesFit?: (box: LabelBox) => boolean
  /** Where the label was the last time, to keep it there while it fits. */
  before?: { caption: number; picture: number | undefined }
}

export interface PlacedLabel {
  caption: LabelBox | undefined
  picture: LabelBox | undefined
  /** The indexes of the places, for the next time. */
  chosen: { caption: number; picture: number | undefined } | undefined
}

/** The space around a label that is already on the screen. */
const GAP = 2
/** While the visitor turns the plan, a new label needs more: it does not come and go at every step. */
const NEW_GAP = 10

/**
 * Chooses the labels that fit without touching, the most important first.
 * The words of every label go before any picture: a visitor needs the number of a room more than its artwork.
 * A label that is on the screen keeps its place while it fits. At rest, a new label needs no more space than the others,
 * so the plan shows the same labels after a move as without it.
 */
export function placeLabels(labels: Label[], isTurning = false): PlacedLabel[] {
  const placed: LabelBox[] = []
  const place = (boxes: LabelBox[], kept: number | undefined, fits = (_: LabelBox) => true, own?: LabelBox) => {
    const order = boxes.map((_, index) => index)
    if (kept !== undefined && kept < boxes.length) order.unshift(...order.splice(kept, 1))
    const gap = kept === undefined && isTurning ? NEW_GAP : GAP
    const index = order.find((candidate) => fits(boxes[candidate]) && placed.every((other) => other === own || !touches(boxes[candidate], other, gap)))
    if (index !== undefined) placed.push(boxes[index])
    return index
  }
  const captions = labels.map(({ captions, before, fits }) => place(captions, before?.caption, fits))
  return labels.map(({ captions: boxes, pictures, picturesFit, before }, index) => {
    const chosen = captions[index]
    if (chosen === undefined) return { caption: undefined, picture: undefined, chosen: undefined }
    const caption = boxes[chosen]
    const places = pictures?.(caption) ?? []
    const picture = pictures && place(places, before?.picture, picturesFit, caption)
    return { caption, picture: picture === undefined ? undefined : places[picture], chosen: { caption: chosen, picture } }
  })
}

function touches(a: LabelBox, b: LabelBox, gap: number): boolean {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap
}
