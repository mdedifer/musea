import { museumIndexSchema, museumSchema, type Museum, type MuseumInfo } from './schema.ts'

/**
 * The only door to the catalogue. The MVP reads static JSON.
 * A future API client implements the same interface, so the screens do not change.
 */
export interface CatalogRepository {
  listMuseums(): Promise<MuseumInfo[]>
  getMuseum(museumId: string): Promise<Museum | null>
  /** "small" is for thumbnails and for the walls of a room: 480 px on the long side. */
  imageUrl(museumId: string, file: string, size?: 'full' | 'small'): string
  audioUrl(museumId: string, file: string): string
}

export class JsonCatalogRepository implements CatalogRepository {
  private readonly baseUrl: string
  private index: Promise<MuseumInfo[]> | undefined

  constructor(baseUrl = '/museums') {
    this.baseUrl = baseUrl
  }

  async listMuseums(): Promise<MuseumInfo[]> {
    const museums = await this.readIndex()
    return museums.filter((museum) => museum.status === 'available')
  }

  async getMuseum(museumId: string): Promise<Museum | null> {
    const index = await this.readIndex()
    if (!index.some((museum) => museum.id === museumId)) return null
    return museumSchema.parse(await this.read(`${museumId}/museum.json`))
  }

  imageUrl(museumId: string, file: string, size: 'full' | 'small' = 'full'): string {
    return `${this.baseUrl}/${museumId}/images/${size === 'small' ? 'small/' : ''}${file}`
  }

  audioUrl(museumId: string, file: string): string {
    return `${this.baseUrl}/${museumId}/audio/${file}`
  }

  /** Every screen needs the index, so it loads once. A failure is not kept: the visitor can try again. */
  private readIndex(): Promise<MuseumInfo[]> {
    this.index ??= this.read('index.json')
      .then((index) => museumIndexSchema.parse(index))
      .catch((error: unknown) => {
        this.index = undefined
        throw error
      })
    return this.index
  }

  private async read(path: string): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/${path}`)
    if (!response.ok) throw new Error(`Catalogue file ${path} failed with status ${response.status}`)
    return response.json()
  }
}
