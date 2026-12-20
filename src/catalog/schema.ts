import { z } from 'zod'

// Contract of a museum package. The app, the build script and the tests share it.

const slug = z.string().regex(/^[a-z0-9-]+$/)
const id = z.string().regex(/^[A-Za-z0-9-]+$/)
const text = z.string().trim().min(1)

export const sourceSchema = z.object({ label: text, url: z.url() })

export const floorSchema = z.object({ id, level: z.number().int(), name: text })

export const roomSchema = z.object({
  id,
  floorId: id,
  /** Number on the door, e.g. "56A". */
  number: text,
  /** A gallery has text and artworks. A passage only completes the plan. */
  kind: z.enum(['gallery', 'passage']),
  title: text,
  intro: z.string(),
  /** Outline in metres (approximate), x to the right and y up, seen from above. */
  polygon: z.array(z.tuple([z.number(), z.number()])).min(3),
  sources: z.array(sourceSchema),
})

export const connectionSchema = z.object({
  from: id,
  to: id,
  kind: z.enum(['door', 'stairs', 'lift']),
})

export const artistSchema = z.object({
  id: slug,
  name: text,
  born: z.number().int().nullable(),
  died: z.number().int().nullable(),
})

export const imageSchema = z.object({
  /** Path from the museum image folder, e.g. "P001174.jpg". */
  file: text,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: text,
  credit: text,
  license: text,
  sourceUrl: z.url(),
})

export const artworkSchema = z.object({
  /** Inventory number of the museum. It is also the id in the URL and the QR code. */
  id,
  roomId: id,
  artistId: slug,
  title: text,
  originalTitle: text,
  kind: z.enum(['painting', 'sculpture', 'object']),
  date: text,
  medium: z.string(),
  dimensions: z.string(),
  /** 1 = must see, 2 = important, 3 = if there is time. The route uses it. */
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Minutes to look at it. The route uses it. */
  minutes: z.number().positive(),
  summary: text,
  description: text,
  image: imageSchema,
  sources: z.array(sourceSchema).min(1),
})

export const museumInfoSchema = z.object({
  id: slug,
  name: text,
  city: text,
  country: text,
  /** Only "available" museums are on the home page. */
  status: z.enum(['available', 'hidden']),
  tagline: text,
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  entranceRoomId: id,
  /** Tells the visitor how old and how exact the plan is. */
  planNotice: text,
})

export const museumSchema = museumInfoSchema.extend({
  floors: z.array(floorSchema).min(1),
  rooms: z.array(roomSchema).min(1),
  connections: z.array(connectionSchema),
  artists: z.array(artistSchema).min(1),
  artworks: z.array(artworkSchema).min(1),
})

export const museumIndexSchema = z.array(museumInfoSchema)

export type Floor = z.infer<typeof floorSchema>
export type Room = z.infer<typeof roomSchema>
export type Connection = z.infer<typeof connectionSchema>
export type Artist = z.infer<typeof artistSchema>
export type Artwork = z.infer<typeof artworkSchema>
export type MuseumInfo = z.infer<typeof museumInfoSchema>
export type Museum = z.infer<typeof museumSchema>
