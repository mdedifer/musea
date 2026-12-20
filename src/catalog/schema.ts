import { z } from 'zod'

// Contract of a museum package. The app, the build script and the tests share it.

const slug = z.string().regex(/^[a-z0-9-]+$/)
const id = z.string().regex(/^[A-Za-z0-9-]+$/)
const text = z.string().trim().min(1)

export const sourceSchema = z.object({ label: text, url: z.url() })

/** What the visitor can be most interested in. "general" is the default. */
export const INTERESTS = ['general', 'history', 'technique', 'curiosities'] as const
export const interestSchema = z.enum(INTERESTS)

const prioritySchema = z.union([z.literal(1), z.literal(2), z.literal(3)])

/** A group of rooms with the same school or subject. It gives colour and name to the plan. */
export const collectionSchema = z.object({
  id: slug,
  name: text,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})

/** The same artwork told for one interest, and how important it is for that interest. */
export const storySchema = z.object({ text, priority: prioritySchema })

/** A recorded text. `ownerId` is a room or an artwork. A room only has "general". */
export const audioClipSchema = z.object({
  ownerType: z.enum(['room', 'artwork']),
  ownerId: id,
  interest: interestSchema,
  /** Path from the museum audio folder. */
  file: text,
  seconds: z.number().positive(),
})

export const floorSchema = z.object({ id, level: z.number().int(), name: text })

export const roomSchema = z.object({
  id,
  floorId: id,
  /** Number on the door, e.g. "56A". */
  number: text,
  /** A gallery has text and artworks. A passage only completes the plan. */
  kind: z.enum(['gallery', 'passage']),
  title: text,
  /** Also useful in a passage: it tells the visitor what hangs there. */
  collectionId: slug.nullable().default(null),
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
  /** 1 = must see, 2 = important, 3 = if there is time. For the general interest. The route uses it. */
  priority: prioritySchema,
  /** Minutes to look at it. The route uses it. */
  minutes: z.number().positive(),
  summary: text,
  /** The text for the general interest. */
  description: text,
  /** The texts for the other interests. Null while they are not written. */
  stories: z
    .object({ history: storySchema, technique: storySchema, curiosities: storySchema })
    .nullable()
    .default(null),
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
  collections: z.array(collectionSchema).default([]),
  rooms: z.array(roomSchema).min(1),
  connections: z.array(connectionSchema),
  artists: z.array(artistSchema).min(1),
  artworks: z.array(artworkSchema).min(1),
  audio: z.array(audioClipSchema).default([]),
})

export const museumIndexSchema = z.array(museumInfoSchema)

export type Interest = z.infer<typeof interestSchema>
export type Collection = z.infer<typeof collectionSchema>
export type AudioClip = z.infer<typeof audioClipSchema>
export type Floor = z.infer<typeof floorSchema>
export type Room = z.infer<typeof roomSchema>
export type Connection = z.infer<typeof connectionSchema>
export type Artist = z.infer<typeof artistSchema>
export type Artwork = z.infer<typeof artworkSchema>
export type MuseumInfo = z.infer<typeof museumInfoSchema>
export type Museum = z.infer<typeof museumSchema>
