import { useEffect, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

const FONT = '600 64px Commissioner'
const LINE = 80

/** A canvas does not wait for web fonts, so the labels do. If the font fails, they use another one. */
export function useLabelFont(): boolean {
  const [isReady, setIsReady] = useState(() => document.fonts.check(FONT))
  useEffect(() => {
    if (isReady) return
    let isMounted = true
    const done = () => isMounted && setIsReady(true)
    document.fonts.load(FONT).then(done, done)
    return () => {
      isMounted = false
    }
  }, [isReady])
  return isReady
}

export function labelTexture(text: string, colour: string): { texture: CanvasTexture; aspect: number } {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  context.font = `${FONT}, sans-serif`
  canvas.width = Math.ceil(context.measureText(text).width) + 8
  canvas.height = LINE
  // A new size resets the context.
  context.font = `${FONT}, sans-serif`
  context.fillStyle = colour
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, canvas.width / 2, LINE / 2 + 4)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return { texture, aspect: canvas.width / LINE }
}
