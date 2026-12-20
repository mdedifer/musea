import type { Artist, Room } from '../catalog/schema.ts'

/** "Room 12", or the name on the door when it is a word, such as "Cloister". */
export function doorName(room: Room): string {
  return /\d/.test(room.number) || room.number.length <= 2 ? `Room ${room.number}` : room.number
}

/** The title, unless it only repeats the door. */
export function roomTitle(room: Room): string | undefined {
  return [room.number, doorName(room), `Room ${room.number}`].includes(room.title) ? undefined : room.title
}

export function fullRoomName(room: Room): string {
  const title = roomTitle(room)
  return title ? `${doorName(room)}, ${title}` : doorName(room)
}

export function lifeOf({ born, died }: Artist): string | undefined {
  if (born && died) return `${born}–${died}`
  if (died) return `died ${died}`
  if (born) return `born ${born}`
  return undefined
}

/** Whole minutes for people. A short walk is never "0 min". */
export function minutesText(minutes: number): string {
  return `${Math.max(1, Math.round(minutes))} min`
}

export function count(amount: number, one: string, many = `${one}s`): string {
  return `${amount} ${amount === 1 ? one : many}`
}

/** The first sentence, and the rest for who wants more. */
export function splitLead(text: string): { lead: string; rest: string } {
  const [first] = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)
  const lead = first?.segment ?? ''
  return { lead: lead.trim(), rest: text.slice(lead.length).trim() }
}
