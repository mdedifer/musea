const paths = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M19 12H5M11 6l-6 6 6 6',
  forward: 'M5 12h14M13 6l6 6-6 6',
  play: 'M8 5.5v13l10-6.5-10-6.5Z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  stop: 'M7 7h10v10H7z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  turnLeft: 'M5 5v5h5M5.6 10a7.5 7.5 0 1 1-1 5',
  turnRight: 'M19 5v5h-5M18.4 10a7.5 7.5 0 1 0 1 5',
  whole: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  pin: 'M12 21c4.5-5 6.5-8.3 6.5-11a6.5 6.5 0 1 0-13 0c0 2.700 2 6 6.500 11ZM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  door: 'M7 20V4h10v16M4 20h16M14 12v.6',
  stairs: 'M4 19h4v-4h4v-4h4V7h4',
  lift: 'M6 4h12v16H6zM9.500 10.500 12 8l2.500 2.500M9.500 13.500 12 16l2.500-2.500',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500H14zM17.500 17.500H20V20h-2.500zM14 20h1M20 14h-1',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14',
} as const

export type IconName = keyof typeof paths

/** Decorative: the control that holds it has its own text or label. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  )
}
