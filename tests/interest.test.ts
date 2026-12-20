import { describe, expect, it } from 'vitest'
import { priorityFor, textFor } from '../src/interest/interest.ts'

const story = (text: string, priority: 1 | 2 | 3) => ({ text, priority })
const artwork = {
  description: 'For everybody',
  priority: 3 as const,
  stories: { history: story('The war', 1), technique: story('The brush', 2), curiosities: story('The ghost', 3) },
}

describe('interest', () => {
  it('changes the text and the priority', () => {
    expect(textFor(artwork, 'history')).toBe('The war')
    expect(priorityFor(artwork, 'history')).toBe(1)
  })

  it('uses the general text and priority by default', () => {
    expect(textFor(artwork, 'general')).toBe('For everybody')
    expect(priorityFor(artwork, 'general')).toBe(3)
  })

  it('uses them also while an artwork has no stories', () => {
    expect(textFor({ ...artwork, stories: null }, 'history')).toBe('For everybody')
    expect(priorityFor({ ...artwork, stories: null }, 'history')).toBe(3)
  })
})
