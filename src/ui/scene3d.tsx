import { Component, type ReactNode } from 'react'

let webGL: boolean | undefined

/** Whether the device can draw in 3D. Each question costs a context, so it only asks once. */
export function hasWebGL(): boolean {
  try {
    webGL ??= document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    webGL = false
  }
  return webGL
}

/** An object that opens a screen goes away under the mouse, so its "out" event never comes. */
export function resetCursor(): void {
  document.body.style.cursor = ''
}

/** The 3D code can fail to download or to start. Then the screen shows its 2D version. */
export class SceneBoundary extends Component<{ fallback: ReactNode; onFail?: () => void; children: ReactNode }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: Error) {
    console.error('The 3D view failed', error)
    this.props.onFail?.()
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
