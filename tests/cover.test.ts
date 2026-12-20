import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { prado } from './prado.ts'

it('preloads the cover that the welcome shows to a new visitor', () => {
  const page = readFileSync('index.html', 'utf8')
  const { file } = prado.coverFor('general').image
  expect(page).toContain(`link.href = '/museums/${prado.museum.id}/images/${file}'`)
})
