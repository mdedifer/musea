import { useDeferredValue, useId, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Guide } from '../catalog/guide.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { count, doorName, roomTitle } from '../ui/roomText.ts'
import { searchMuseum } from './searchMuseum.ts'

export function SearchDialog({ guide, onClose }: { guide: Guide; onClose: () => void }) {
  const { museum } = guide
  const inputId = useId()
  const [text, setText] = useState('')
  const query = useDeferredValue(text)
  const { rooms, artworks, artists } = useMemo(() => searchMuseum(museum, query), [museum, query])
  const total = rooms.length + artworks.length + artists.length

  return (
    <Dialog className="search" label={`Search ${museum.name}`} onClose={onClose}>
      {(close) => (
        <>
          <form role="search" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor={inputId}>Search a room, an artwork or an artist</label>
            <input
              id={inputId}
              type="search"
              data-autofocus
              autoComplete="off"
              enterKeyHint="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </form>
          <p className="search-count" role="status">
            {query.trim() === ''
              ? 'Type a room number, a title or a name.'
              : total === 0
                ? `Nothing found for “${query.trim()}”. Try fewer letters.`
                : count(total, 'result')}
          </p>
          <Group title="Rooms" isEmpty={rooms.length === 0}>
            {rooms.map((room) => (
              <li key={room.id}>
                <Link to={`/${museum.id}/room/${room.id}`} onClick={close}>
                  <strong>{doorName(room)}</strong>
                  <span>{[roomTitle(room), guide.floorName(room.floorId)].filter(Boolean).join(', ')}</span>
                </Link>
              </li>
            ))}
          </Group>
          <Group title="Artworks" isEmpty={artworks.length === 0}>
            {artworks.map((artwork) => (
              <li key={artwork.id}>
                <Link to={`/${museum.id}/work/${artwork.id}`} onClick={close}>
                  <strong>{artwork.title}</strong>
                  <span>
                    {guide.artistOf(artwork).name}, {doorName(guide.room(artwork.roomId)!)}
                  </span>
                </Link>
              </li>
            ))}
          </Group>
          <Group title="Artists" isEmpty={artists.length === 0}>
            {artists.map((artist) => {
              const works = museum.artworks.filter((artwork) => artwork.artistId === artist.id)
              return (
                <li key={artist.id}>
                  <button type="button" onClick={() => setText(artist.name)}>
                    <strong>{artist.name}</strong>
                    <span>Show {count(works.length, 'artwork')}</span>
                  </button>
                </li>
              )
            })}
          </Group>
        </>
      )}
    </Dialog>
  )
}

function Group({ title, isEmpty, children }: { title: string; isEmpty: boolean; children: ReactNode }) {
  if (isEmpty) return null
  return (
    <section>
      <h2>{title}</h2>
      <ul className="search-results">{children}</ul>
    </section>
  )
}
