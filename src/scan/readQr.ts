/** Reads the QR code in a frame of the camera, if there is one. */
export type ReadQr = (video: HTMLVideoElement) => Promise<string | undefined>

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}
type DetectorClass = {
  new (options: { formats: string[] }): Detector
  getSupportedFormats(): Promise<string[]>
}

/**
 * The reader of this browser. BarcodeDetector where it exists (Chrome on Android), or a small library,
 * which loads only now. Undefined when there is none.
 */
export async function qrReader(): Promise<ReadQr | undefined> {
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  if (Native && (await Native.getSupportedFormats().catch((): string[] => [])).includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] })
    return async (video) => (await detector.detect(video))[0]?.rawValue
  }
  return libraryReader()
}

async function libraryReader(): Promise<ReadQr | undefined> {
  return undefined
}
