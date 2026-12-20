import { parseDimensions } from './dimensions.ts'

const PERSON = { height: 170, width: 46 }
const GAP = 24

/** The artwork next to a person, at the same scale. A photo on a phone hides the real size. */
export function SizeFigure({ dimensions }: { dimensions: string }) {
  const size = parseDimensions(dimensions)
  if (!size) return null
  const width = size.width + GAP + PERSON.width
  const height = Math.max(size.height, PERSON.height)
  const personX = size.width + GAP + PERSON.width / 2
  const floor = height

  return (
    <figure className="size-figure">
      <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} aria-hidden="true">
        {/* Paintings hang with their centre near the eyes, and never under the floor. */}
        <rect y={Math.max(0, Math.min(floor - size.height, floor - 150 - size.height / 2))} width={size.width} height={size.height} />
        <g transform={`translate(${personX} ${floor - PERSON.height})`}>
          <circle cy="12" r="11" />
          <path d="M-12 27h24q10 0 11 11l3 52q0 5-4 5t-5-5l-4-38-2 46-3 67q0 5-5 5t-5-5l-2-60-2 60q0 5-5 5t-5-5l-3-67-2-46-4 38q-1 5-5 5t-4-5l3-52q1-11 11-11Z" />
        </g>
      </svg>
      <figcaption>Next to a person of 1.70&nbsp;m</figcaption>
    </figure>
  )
}
