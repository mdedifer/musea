import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'

interface Props {
  label: string
  className: string
  onClose: () => void
  /** The content gets `close`, for links that leave the dialog. */
  children: (close: () => void) => ReactNode
}

/** A full-screen modal. It is open while it is mounted. The browser handles Escape, the back gesture and the focus. */
export function Dialog({ label, className, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = () => ref.current?.close()

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])

  return (
    <dialog ref={ref} className={`dialog ${className}`} aria-label={label} onClose={onClose}>
      <button type="button" className="icon-button dialog-close" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      {children(close)}
    </dialog>
  )
}
