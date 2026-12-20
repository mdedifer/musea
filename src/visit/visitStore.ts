import { emptyVisit, visitSchema, type Visit } from './visit.ts'

const keyOf = (museumId: string) => `musea:visit:${museumId}`

/** Keeps each visit in the browser. Nothing leaves the device. */
export class VisitStore {
  private readonly visits = new Map<string, Visit>()
  private readonly listeners = new Set<() => void>()
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'>

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'>) {
    this.storage = storage
  }

  get(museumId: string): Visit {
    let visit = this.visits.get(museumId)
    if (!visit) {
      visit = this.read(museumId)
      this.visits.set(museumId, visit)
    }
    return visit
  }

  set(museumId: string, visit: Visit): void {
    this.visits.set(museumId, visit)
    try {
      this.storage.setItem(keyOf(museumId), JSON.stringify(visit))
    } catch (error) {
      // Private mode or a full disk. The visit still works until the page closes.
      console.warn('The visit could not be saved', error)
    }
    this.notify()
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Another tab changed the storage, for example after a QR code opened a new one. */
  refresh(): void {
    this.visits.clear()
    this.notify()
  }

  private notify(): void {
    for (const listener of this.listeners) listener()
  }

  private read(museumId: string): Visit {
    try {
      const saved = this.storage.getItem(keyOf(museumId))
      return saved ? visitSchema.parse(JSON.parse(saved)) : emptyVisit
    } catch (error) {
      console.warn('The saved visit could not be read', error)
      return emptyVisit
    }
  }
}
