import type { Room } from '../catalog/schema.ts'

export function Sources({ sources }: { sources: Room['sources'] }) {
  if (sources.length === 0) return null
  return (
    <section className="sources">
      <h2>Sources</h2>
      <ul>
        {sources.map(({ label, url }) => (
          <li key={`${label} ${url}`}>
            <a href={url} target="_blank" rel="noreferrer">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
