/** Reads "318 × 276 cm" as height and width in centimetres. Other formats give undefined. */
export function parseDimensions(text: string): { height: number; width: number } | undefined {
  const match = /^\s*(\d+(?:\.\d+)?)\s*(?:cm)?\s*[×x]\s*(\d+(?:\.\d+)?)\s*cm\s*$/i.exec(text)
  return match ? { height: Number(match[1]), width: Number(match[2]) } : undefined
}
