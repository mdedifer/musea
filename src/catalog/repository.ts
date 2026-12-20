import { museumIndexSchema, museumSchema, type Museum, type MuseumInfo } from './schema.ts'

/**
 * The only door to the catalogue. The MVP reads static JSON.
 * A future API client implements the same interface, so the screens do not change.
 */
export interface CatalogRepository {
  listMuseums(): Promise<MuseumInfo[]>
  getMuseum(museumId: string): Promise<Museum | null>
  imageUrl(museumId: string, file: string): string
}

export class JsonCatalogRepository implements CatalogRepository {
  private readonly baseUrl: string

  constructor(baseUrl = '/museums') {
    this.baseUrl = baseUrl
  }

  async listMuseums(): Promise<MuseumInfo[]> {
    const museums = museumIndexSchema.parse(await this.read('index.json'))
    return museums.filter((museum) => museum.status === 'available')
  }

  async getMuseum(museumId: string): Promise<Museum | null> {
    const index = museumIndexSchema.parse(await this.read('index.json'))
    if (!index.some((museum) => museum.id === museumId)) return null
    return museumSchema.parse(await this.read(`${museumId}/museum.json`))
  }

  imageUrl(museumId: string, file: string): string {
    return `${this.baseUrl}/${museumId}/images/${file}`
  }

  private async read(path: string): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/${path}`)
    if (!response.ok) throw new Error(`Catalogue file ${path} failed with status ${response.status}`)
    return response.json()
  }
}
