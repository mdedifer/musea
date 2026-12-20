import type { Texture } from 'three'

export type LoadTexture = (url: string, onLoad: (texture: Texture) => void, onError: (error: unknown) => void) => Texture

/**
 * Loads a photo for the graphics card, and gives back how to free it. A large photo takes more than 10 MB there,
 * so nobody keeps it: a photo that failed, or one from another visit to the room, loads again.
 */
export function openPhoto(load: LoadTexture, url: string, onReady: (texture: Texture) => void): () => void {
  let isOpen = true
  const texture = load(
    url,
    (loaded) => {
      if (isOpen) onReady(loaded)
      else loaded.dispose()
    },
    (error) => {
      if (isOpen) console.warn(`The photo ${url} did not load`, error)
    },
  )
  return () => {
    isOpen = false
    texture.dispose()
  }
}
