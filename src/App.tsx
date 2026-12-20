import { useEffect, useState } from 'react'
import { JsonCatalogRepository } from './catalog/repository.ts'
import type { MuseumInfo } from './catalog/schema.ts'

const catalog = new JsonCatalogRepository()

// Placeholder page. It proves that the catalogue reaches the browser.
export function App() {
  const [museums, setMuseums] = useState<MuseumInfo[]>([])
  const [error, setError] = useState<string>()

  useEffect(() => {
    catalog.listMuseums().then(setMuseums, (reason: Error) => setError(reason.message))
  }, [])

  return (
    <main>
      <h1>Musea</h1>
      {error && <p role="alert">{error}</p>}
      <ul>
        {museums.map((museum) => (
          <li key={museum.id}>{museum.name}</li>
        ))}
      </ul>
    </main>
  )
}
