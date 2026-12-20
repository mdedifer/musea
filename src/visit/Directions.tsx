import type { Guide } from '../catalog/guide.ts'
import { Icon } from '../ui/Icon.tsx'
import { doorName } from '../ui/roomText.ts'

/** The rooms on the way, with the floor when it changes. */
export function Directions({ guide, path }: { guide: Guide; path: string[] }) {
  const steps = path.slice(1).map((roomId, index) => {
    const from = guide.room(path[index])!
    const room = guide.room(roomId)!
    return { room, newFloor: room.floorId === from.floorId ? undefined : guide.floorName(room.floorId) }
  })
  return (
    <ol className="directions">
      {steps.map(({ room, newFloor }) => (
        <li key={room.id}>
          <Icon name={newFloor ? 'stairs' : 'forward'} />
          {doorName(room)}
          {newFloor && <span>({newFloor})</span>}
        </li>
      ))}
    </ol>
  )
}
