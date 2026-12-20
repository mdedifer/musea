import { INTERESTS, type Artwork, type Interest } from '../catalog/schema.ts'

export { INTERESTS, type Interest }

export const interestNames: Record<Interest, string> = {
  general: 'Highlights',
  history: 'History',
  technique: 'Technique',
  curiosities: 'Curiosities',
}

type Story = Pick<Artwork, 'description' | 'priority' | 'stories'>

/** How important an artwork is for an interest. Without its own stories, as in general. */
export function priorityFor(artwork: Story, interest: Interest): Artwork['priority'] {
  return interest === 'general' ? artwork.priority : (artwork.stories?.[interest].priority ?? artwork.priority)
}

export function textFor(artwork: Story, interest: Interest): string {
  return interest === 'general' ? artwork.description : (artwork.stories?.[interest].text ?? artwork.description)
}
