import type { Point } from '../catalog/geometry.ts'
import type { Artwork } from '../catalog/schema.ts'
import { parseDimensions } from '../ui/dimensions.ts'

/** An artwork on a wall, in metres. */
export interface Hung {
  artwork: Artwork
  width: number
  height: number
  /** The middle of the artwork on the plan of the room. */
  at: Point
  /** Height of its middle over the floor. */
  middle: number
  /** Points from the wall to the inside of the room. Its length is 1. */
  facing: Point
}

/** For an artwork without a size in the data. */
const USUAL_HEIGHT = 1
const EYES = 1.55
/** A tall picture starts here, so it does not stand on the floor. */
const LOWEST = 0.45
const CORNER = 0.5
const SHORTEST_WALL = 1.2
const SMALLEST_GAP = 0.25

/** The real size. The photo gives the proportion, so the picture never looks stretched. */
export function sizeOf({ dimensions, image }: Pick<Artwork, 'dimensions' | 'image'>): { width: number; height: number } {
  const height = (parseDimensions(dimensions)?.height ?? USUAL_HEIGHT * 100) / 100
  return { height, width: (height * image.width) / image.height }
}

/**
 * Hangs the artworks around the room, in their order and to scale with each other.
 * Nobody publishes their real place on the wall, so this is only a tidy arrangement:
 * the widest gap that lets all of them fit. In a room that is too small, all of them shrink the same.
 */
export function hang(outline: Point[], artworks: Artwork[]): Hung[] {
  const walls = wallsOf(outline)
  for (let scale = 1; ; scale *= 0.9) {
    const sized = artworks.map((artwork) => {
      const { width, height } = sizeOf(artwork)
      return { artwork, width: width * scale, height: height * scale }
    })
    let groups = share(walls, sized, SMALLEST_GAP)
    if (!groups && scale > 0.05) continue
    for (let gap = SMALLEST_GAP; groups; gap += 0.1) {
      const wider = share(walls, sized, gap)
      if (!wider || gap > 12) break
      groups = wider
    }
    return (groups ?? []).flatMap((group, index) => centreOn(walls[index], group))
  }
}

interface Wall {
  from: Point
  along: Point
  facing: Point
  length: number
}

type Sized = Pick<Hung, 'artwork' | 'width' | 'height'>

function wallsOf(outline: Point[]): Wall[] {
  const area = outline.reduce((sum, [x1, y1], index) => {
    const [x2, y2] = outline[(index + 1) % outline.length]
    return sum + x1 * y2 - x2 * y1
  }, 0)
  const side = Math.sign(area)
  const walls = outline.map((from, index): Wall => {
    const to = outline[(index + 1) % outline.length]
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const along: Point = length === 0 ? [0, 0] : [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    return { from, along, facing: [-along[1] * side, along[0] * side], length }
  })
  return walls.filter(({ length }) => length >= SHORTEST_WALL)
}

/** Fills each wall before the next one. Gives nothing when some artwork has no place. */
function share(walls: Wall[], artworks: Sized[], gap: number): Sized[][] | undefined {
  const pending = [...artworks]
  const groups = walls.map(({ length }) => {
    const group: Sized[] = []
    let free = length - 2 * CORNER
    while (pending.length > 0) {
      const needed = pending[0].width + (group.length > 0 ? gap : 0)
      if (needed > free) break
      free -= needed
      group.push(pending.shift()!)
    }
    return group
  })
  return pending.length === 0 ? groups : undefined
}

function centreOn({ from, along, facing, length }: Wall, group: Sized[]): Hung[] {
  const gap = (length - group.reduce((sum, { width }) => sum + width, 0)) / (group.length + 1)
  let start = 0
  return group.map((sized) => {
    const place = start + gap + sized.width / 2
    start += gap + sized.width
    return {
      ...sized,
      at: [from[0] + along[0] * place, from[1] + along[1] * place],
      middle: Math.max(EYES, LOWEST + sized.height / 2),
      facing,
    }
  })
}
