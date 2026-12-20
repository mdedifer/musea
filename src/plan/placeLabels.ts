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
}

export interface PlacedLabel {
  caption: LabelBox | undefined
  picture: LabelBox | undefined
}

const GAP = 2

/**
 * Chooses the labels that fit without touching, the most important first.
 * The words of every label go before any picture: a visitor needs the number of a room more than its artwork.
 */
export function placeLabels(labels: Label[]): PlacedLabel[] {
  const placed: LabelBox[] = []
  const place = (boxes: LabelBox[], own?: LabelBox) => {
    const box = boxes.find((candidate) => placed.every((other) => other === own || !touches(candidate, other)))
    if (box) placed.push(box)
    return box
  }
  const captions = labels.map((label) => place(label.captions))
  return labels.map(({ pictures }, index) => {
    const caption = captions[index]
    return { caption, picture: caption && pictures && place(pictures(caption), caption) }
  })
}

function touches(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP
}
