// Builds the catalogue: data/<museum>/*.json -> SQLite (relations and checks) -> public/museums/*.json.
// SQLite only lives in this step. The browser reads the exported JSON.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { findProblems } from '../src/catalog/rules.ts'
import { museumInfoSchema, museumSchema, type Museum, type MuseumInfo } from '../src/catalog/schema.ts'

type Row = Record<string, unknown>

const scriptsDir = dirname(fileURLToPath(import.meta.url))

export function buildCatalog(dataDir: string, outDir: string, dbPath = ':memory:'): MuseumInfo[] {
  const db = new DatabaseSync(dbPath)
  try {
    db.exec(readFileSync(join(scriptsDir, 'schema.sql'), 'utf8'))
    const museumIds = readdirSync(dataDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(dataDir, entry.name, 'museum.json')))
      .map((entry) => entry.name)

    const index = museumIds.map((museumId) => {
      insertMuseum(db, readPackage(join(dataDir, museumId), museumId))
      const museum = exportMuseum(db, museumId)
      const problems = [...findProblems(museum), ...findMissingFiles(museum, join(outDir, museumId))]
      if (problems.length > 0) throw new Error(`Museum "${museumId}":\n- ${problems.join('\n- ')}`)
      mkdirSync(join(outDir, museumId), { recursive: true })
      writeFileSync(join(outDir, museumId, 'museum.json'), JSON.stringify(museum))
      return museumInfoSchema.parse(museum)
    })

    writeFileSync(join(outDir, 'index.json'), JSON.stringify(index))
    return index
  } finally {
    db.close()
  }
}

function findMissingFiles(museum: Museum, museumDir: string): string[] {
  const images = museum.artworks.flatMap((artwork) =>
    [artwork.image.file, `small/${artwork.image.file}`]
      .filter((file) => !existsSync(join(museumDir, 'images', file)))
      .map((file) => `artwork ${artwork.id} has no image file ${file}`),
  )
  const audio = museum.audio
    .filter((clip) => !existsSync(join(museumDir, 'audio', clip.file)))
    .map((clip) => `${clip.ownerType} ${clip.ownerId} has no audio file ${clip.file}`)
  return [...images, ...audio]
}

function readPackage(dir: string, museumId: string): Museum {
  const read = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))
  const readOptional = (name: string) => (existsSync(join(dir, `${name}.json`)) ? read(name) : undefined)
  const parsed = museumSchema.safeParse({
    ...read('museum'),
    floors: read('floors'),
    collections: readOptional('collections'),
    rooms: read('rooms'),
    connections: read('connections'),
    artists: read('artists'),
    artworks: read('artworks'),
    audio: readOptional('audio'),
  })
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`Museum "${museumId}":\n- ${issues.join('\n- ')}`)
  }
  if (parsed.data.id !== museumId) throw new Error(`Folder "${museumId}" holds museum "${parsed.data.id}"`)
  return parsed.data
}

function insertMuseum(db: DatabaseSync, museum: Museum): void {
  const m = museum.id
  const json = JSON.stringify
  const insert = (table: string, rows: (string | number | null)[][]) => {
    if (rows.length === 0) return
    const statement = db.prepare(`INSERT INTO ${table} VALUES (${rows[0].map(() => '?').join(', ')})`)
    for (const row of rows) {
      try {
        statement.run(...row)
      } catch (error) {
        throw new Error(`Museum "${m}", ${table} ${row.slice(1, 3).join(' / ')}: ${(error as Error).message}`)
      }
    }
  }
  insert('museum', [[m, json(museumInfoSchema.parse(museum))]])
  insert('floor', museum.floors.map((f) => [m, f.id, f.level, f.name]))
  insert('collection', museum.collections.map((c) => [m, c.id, c.name, c.color]))
  insert('room', museum.rooms.map((r) => [
    m, r.id, r.floorId, r.number, r.kind, r.title, r.collectionId, r.intro, json(r.polygon), json(r.sources),
  ]))
  insert('connection', museum.connections.map((c) => [m, c.from, c.to, c.kind]))
  insert('artist', museum.artists.map((a) => [m, a.id, a.name, a.born, a.died]))
  insert('artwork', museum.artworks.map((a) => [
    m, a.id, a.roomId, a.artistId, a.title, a.originalTitle, a.kind, a.date, a.medium, a.dimensions,
    a.priority, a.minutes, a.summary, a.description, json(a.image), json(a.sources),
  ]))
  insert('story', museum.artworks.flatMap((a) =>
    Object.entries(a.stories ?? {}).map(([interest, story]) => [m, a.id, interest, story.text, story.priority]),
  ))
  insert('audio_clip', museum.audio.map((c) => [m, c.ownerType, c.ownerId, c.interest, c.file, c.seconds]))
}

function exportMuseum(db: DatabaseSync, museumId: string): Museum {
  const all = (sql: string) => db.prepare(sql).all(museumId) as Row[]
  const parse = (value: unknown) => JSON.parse(value as string)
  const stories = new Map<unknown, Record<string, unknown>>()
  for (const row of all('SELECT artwork_id, interest, text, priority FROM story WHERE museum_id = ?')) {
    stories.set(row.artwork_id, {
      ...stories.get(row.artwork_id),
      [row.interest as string]: { text: row.text, priority: row.priority },
    })
  }
  return museumSchema.parse({
    ...parse(all('SELECT info FROM museum WHERE id = ?')[0].info),
    floors: all('SELECT id, level, name FROM floor WHERE museum_id = ? ORDER BY level'),
    collections: all('SELECT id, name, color FROM collection WHERE museum_id = ? ORDER BY id'),
    rooms: all(`SELECT id, floor_id AS floorId, number, kind, title, collection_id AS collectionId, intro, polygon, sources
      FROM room WHERE museum_id = ? ORDER BY id`)
      .map((row) => ({ ...row, polygon: parse(row.polygon), sources: parse(row.sources) })),
    connections: all(`SELECT from_room AS "from", to_room AS "to", kind
      FROM connection WHERE museum_id = ? ORDER BY from_room, to_room`),
    artists: all('SELECT id, name, born, died FROM artist WHERE museum_id = ? ORDER BY name'),
    artworks: all(`SELECT id, room_id AS roomId, artist_id AS artistId, title, original_title AS originalTitle,
        kind, date, medium, dimensions, priority, minutes, summary, description, image, sources
      FROM artwork WHERE museum_id = ? ORDER BY room_id, priority, id`)
      .map((row) => ({
        ...row,
        stories: stories.get(row.id) ?? null,
        image: parse(row.image),
        sources: parse(row.sources),
      })),
    audio: all(`SELECT owner_type AS ownerType, owner_id AS ownerId, interest, file, seconds
      FROM audio_clip WHERE museum_id = ? ORDER BY owner_type, owner_id, interest`),
  })
}

if (import.meta.main) {
  const root = join(scriptsDir, '..')
  const dbPath = join(root, '.cache', 'musea.db')
  mkdirSync(dirname(dbPath), { recursive: true })
  rmSync(dbPath, { force: true })
  const museums = buildCatalog(join(root, 'data'), join(root, 'public', 'museums'), dbPath)
  console.log(`Catalogue built: ${museums.map((museum) => museum.id).join(', ')}`)
}
