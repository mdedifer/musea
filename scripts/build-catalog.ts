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
      const problems = [...findProblems(museum), ...findMissingImages(museum, join(outDir, museumId, 'images'))]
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

function findMissingImages(museum: Museum, imagesDir: string): string[] {
  return museum.artworks
    .filter((artwork) => !existsSync(join(imagesDir, artwork.image.file)))
    .map((artwork) => `artwork ${artwork.id} has no image file ${artwork.image.file}`)
}

function readPackage(dir: string, museumId: string): Museum {
  const read = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))
  const parsed = museumSchema.safeParse({
    ...read('museum'),
    floors: read('floors'),
    rooms: read('rooms'),
    connections: read('connections'),
    artists: read('artists'),
    artworks: read('artworks'),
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
  insert('room', museum.rooms.map((r) => [
    m, r.id, r.floorId, r.number, r.kind, r.title, r.intro, json(r.polygon), json(r.sources),
  ]))
  insert('connection', museum.connections.map((c) => [m, c.from, c.to, c.kind]))
  insert('artist', museum.artists.map((a) => [m, a.id, a.name, a.born, a.died]))
  insert('artwork', museum.artworks.map((a) => [
    m, a.id, a.roomId, a.artistId, a.title, a.originalTitle, a.kind, a.date, a.medium, a.dimensions,
    a.priority, a.minutes, a.summary, a.description, json(a.image), json(a.sources),
  ]))
}

function exportMuseum(db: DatabaseSync, museumId: string): Museum {
  const all = (sql: string) => db.prepare(sql).all(museumId) as Row[]
  const parse = (value: unknown) => JSON.parse(value as string)
  return museumSchema.parse({
    ...parse(all('SELECT info FROM museum WHERE id = ?')[0].info),
    floors: all('SELECT id, level, name FROM floor WHERE museum_id = ? ORDER BY level'),
    rooms: all(`SELECT id, floor_id AS floorId, number, kind, title, intro, polygon, sources
      FROM room WHERE museum_id = ? ORDER BY id`)
      .map((row) => ({ ...row, polygon: parse(row.polygon), sources: parse(row.sources) })),
    connections: all(`SELECT from_room AS "from", to_room AS "to", kind
      FROM connection WHERE museum_id = ? ORDER BY from_room, to_room`),
    artists: all('SELECT id, name, born, died FROM artist WHERE museum_id = ? ORDER BY name'),
    artworks: all(`SELECT id, room_id AS roomId, artist_id AS artistId, title, original_title AS originalTitle,
        kind, date, medium, dimensions, priority, minutes, summary, description, image, sources
      FROM artwork WHERE museum_id = ? ORDER BY room_id, priority, id`)
      .map((row) => ({ ...row, image: parse(row.image), sources: parse(row.sources) })),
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
