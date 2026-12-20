import { describe, expect, it } from 'vitest'
import { GUIDE_ORIGIN, targetOf } from '../src/scan/qrTarget.ts'

const here = 'http://127.0.0.1:5173'

describe('a QR code', () => {
  it('of the guide opens its room inside the app', () => {
    expect(targetOf(`${GUIDE_ORIGIN}/prado/room/12`, here)).toEqual({ kind: 'guide', path: '/prado/room/12' })
    expect(targetOf(` ${GUIDE_ORIGIN}/prado?tour=time#plan\n`, here)).toEqual({ kind: 'guide', path: '/prado?tour=time#plan' })
  })

  it('of the same address where the guide runs also opens', () => {
    expect(targetOf(`${here}/prado/work/P001174`, here)).toEqual({ kind: 'guide', path: '/prado/work/P001174' })
  })

  it('of another site does not open, and says which one', () => {
    expect(targetOf('https://example.com/prado/room/12', here)).toEqual({ kind: 'other', site: 'example.com' })
    expect(targetOf('https://musea-guide.vercel.app.example.com/', here)).toEqual({ kind: 'other', site: 'musea-guide.vercel.app.example.com' })
  })

  it('that is not a web address is unknown', () => {
    expect(targetOf('ROOM 12', here)).toEqual({ kind: 'unknown' })
    expect(targetOf('javascript:alert(1)', here)).toEqual({ kind: 'unknown' })
  })
})
