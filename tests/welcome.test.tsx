import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route as Screen, Routes } from 'react-router'
import { expect, it } from 'vitest'
import { CatalogProvider } from '../src/catalog/CatalogContext.tsx'
import { JsonCatalogRepository } from '../src/catalog/repository.ts'
import { planRoute } from '../src/route/planRoute.ts'
import { Welcome } from '../src/screens/Welcome.tsx'
import { prado } from './prado.ts'

it('goes to the plan through the router, which keeps the scroll of each screen', () => {
  const { museum } = prado
  const nothing = () => {}
  const welcome = (
    <Welcome
      guide={prado}
      trip={{ minutes: 30, startRoomId: museum.entranceRoomId, interest: 'general' }}
      route={planRoute(museum, museum.entranceRoomId, 30)}
      onMinutes={nothing}
      onInterest={nothing}
      onStartRoom={nothing}
      onStart={nothing}
    />
  )
  const page = renderToStaticMarkup(
    <CatalogProvider catalog={new JsonCatalogRepository()}>
      <MemoryRouter initialEntries={[`/${museum.id}`]}>
        <Routes>
          <Screen path="/:museumId" element={welcome} />
        </Routes>
      </MemoryRouter>
    </CatalogProvider>,
  )
  // The router writes the whole path. A plain anchor has only the hash.
  expect(page).toContain(`href="/${museum.id}#plan"`)
  expect(page).not.toContain('href="#')
})
