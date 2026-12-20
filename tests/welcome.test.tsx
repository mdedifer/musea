import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route as Screen, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CatalogProvider } from '../src/catalog/CatalogContext.tsx'
import { JsonCatalogRepository } from '../src/catalog/repository.ts'
import { Welcome } from '../src/screens/Welcome.tsx'
import { prado } from './prado.ts'

function welcome(hasRoute: boolean): string {
  const { museum } = prado
  const nothing = () => {}
  const page = <Welcome guide={prado} cover={prado.coverFor('general')} hasRoute={hasRoute} onTour={nothing} onScan={nothing} />
  return renderToStaticMarkup(
    <CatalogProvider catalog={new JsonCatalogRepository()}>
      <MemoryRouter initialEntries={[`/${museum.id}`]}>
        <Routes>
          <Screen path="/:museumId" element={page} />
        </Routes>
      </MemoryRouter>
    </CatalogProvider>,
  )
}

describe('the welcome', () => {
  it('has three ways in, and the plan goes through the router, which keeps the scroll of each screen', () => {
    const page = welcome(false)
    expect(page).toContain('Start a guided tour')
    expect(page).toContain('Scan a QR code')
    expect(page).toContain(`href="/${prado.museum.id}#plan"`)
    expect(page).not.toContain('href="#')
    expect(page.match(/button-main/g)).toHaveLength(1)
  })

  it('offers to go on with a route that has started', () => {
    const page = welcome(true)
    expect(page).toContain('Continue my route')
    expect(page).not.toContain('Start a guided tour')
    expect(page.match(/button-main/g)).toHaveLength(1)
  })
})
