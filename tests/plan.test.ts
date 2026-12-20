import { describe, expect, it } from 'vitest'
import { contains, distanceToEdge, insetOutline, type Point } from '../src/catalog/geometry.ts'
import type { Collection, Room } from '../src/catalog/schema.ts'
import { placeLabels, type Label, type LabelBox } from '../src/plan/placeLabels.ts'
import { exitOf, namesOf, type PlanRoom } from '../src/plan/planScene.ts'

const box = (x: number, y: number, width = 10, height = 10): LabelBox => ({ x, y, width, height })

const shown = (labels: Label[], isTurning = false) =>
  placeLabels(labels, isTurning).map(({ caption, picture }) => (picture ? 'picture' : caption ? 'words' : 'nothing'))

describe('labels of the plan', () => {
  it('shows the labels that do not touch', () => {
    expect(shown([{ captions: [box(0, 0)] }, { captions: [box(20, 0)] }])).toEqual(['words', 'words'])
  })

  it('hides the less important of two labels that touch', () => {
    const labels = [box(0, 0), box(5, 5), box(20, 0)].map((caption) => ({ captions: [caption] }))
    expect(shown(labels)).toEqual(['words', 'nothing', 'words'])
  })

  it('moves the words to their next place when the best one is taken', () => {
    const [, second] = placeLabels([{ captions: [box(0, 0)] }, { captions: [box(5, 5), box(25, 25)] }])
    expect(second.caption).toEqual(box(25, 25))
  })

  it('never covers the number of a room with the picture of a more important one', () => {
    const pictures = ({ x, y }: LabelBox) => [box(x, y - 30, 10, 30)]
    expect(shown([{ captions: [box(0, 40)], pictures }, { captions: [box(0, 20)] }])).toEqual(['words', 'words'])
  })

  it('puts the picture on another side when the first one is taken', () => {
    const pictures = ({ x, y }: LabelBox) => [box(x, y - 30, 10, 30), box(x + 25, y - 20, 10, 30)]
    const [first] = placeLabels([{ captions: [box(0, 40)], pictures }, { captions: [box(0, 20)] }])
    expect(first.picture).toEqual(box(25, 20, 10, 30))
  })

  it('keeps a label in its place while it fits, even when a better one is free', () => {
    const [label] = placeLabels([{ captions: [box(0, 0), box(40, 0)], before: { caption: 1, picture: undefined } }])
    expect(label.caption).toEqual(box(40, 0))
    expect(label.chosen).toEqual({ caption: 1, picture: undefined })
  })

  it('leaves more space around a new label than around one on the screen', () => {
    const near = () => [{ captions: [box(0, 0)] }, { captions: [box(15, 0)] }]
    expect(shown(near(), true)).toEqual(['words', 'nothing'])
    const [first, second] = near()
    expect(shown([first, { ...second, before: { caption: 0, picture: undefined } }], true)).toEqual(['words', 'words'])
  })

  it('at rest, shows the same labels after a move as without it', () => {
    // As after a trip of the camera to the next stop: two numbers that were not on the screen, near others.
    const labels = [box(0, 0), box(15, 0), box(30, 0), box(0, 15)].map((caption) => ({ captions: [caption] }))
    const fresh = shown(labels)
    const after = shown(labels.map((label, index) => (index === 0 ? { ...label, before: { caption: 0, picture: undefined } } : label)))
    expect(after).toEqual(fresh)
    expect(fresh).toEqual(['words', 'words', 'words', 'words'])
  })

  it('does not draw a label without a place', () => {
    expect(shown([{ captions: [] }, { captions: [box(0, 0)] }])).toEqual(['nothing', 'words'])
  })
})

const red: Collection = { id: 'red', name: 'Red', color: '#ff0000' }
const blue: Collection = { id: 'blue', name: 'Blue', color: '#0000ff' }

function room(id: string, x: number, y: number, collection?: Collection): PlanRoom {
  const polygon: Point[] = [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]]
  return {
    room: { id, polygon } as unknown as Room,
    state: 'open',
    middle: [x + 5, y + 5],
    collection,
    artwork: undefined,
    priority: 3,
    marks: [],
    exitTo: undefined,
  }
}

describe('names of the collections', () => {
  it('gives one name to each collection, beside its largest group', () => {
    const rooms = [room('a', 0, 0, red), room('b', 11, 0, red), room('c', 90, 0, red), room('d', 22, 0, blue), room('e', 40, 0)]
    expect(namesOf(rooms).map(({ collection }) => collection.id)).toEqual(['red', 'blue'])
    expect(namesOf(rooms)[0].from[0]).toBeLessThan(22)
  })

  it('puts the name outside every room', () => {
    const block = [0, 11, 22].flatMap((x) => [0, 11, 22].map((y) => room(`${x}-${y}`, x, y, x === 11 && y === 11 ? red : blue)))
    for (const { position } of namesOf(block)) {
      for (const { room } of block) {
        expect(contains(room.polygon, position)).toBe(false)
        expect(distanceToEdge(room.polygon, position)).toBeGreaterThan(4)
      }
    }
  })
})

describe('walls', () => {
  const square: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]]

  it('go inside the room, also when the outline turns the other way', () => {
    expect(insetOutline(square, 1)).toEqual([[1, 1], [9, 1], [9, 9], [1, 9]])
    expect(insetOutline(square.toReversed(), 1)).toEqual([[1, 9], [9, 9], [9, 1], [1, 1]])
  })

  it('follow a corner that points inwards', () => {
    const corridor: Point[] = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]]
    for (const point of insetOutline(corridor, 1)) {
      expect(contains(corridor, point)).toBe(true)
      expect(distanceToEdge(corridor, point)).toBeGreaterThan(0.99)
    }
  })
})

describe('way to another floor', () => {
  const at = (id: string, floorId: string) => ({ id, floorId }) as Room
  const path = [at('a', '0'), at('stairs', '0'), at('landing', '1'), at('b', '1')]

  it('leaves from the last room of this floor', () => {
    expect(exitOf(path, '0')).toEqual({ room: path[1], floorId: '1' })
  })

  it('does not exist on the floor of the next stop', () => {
    expect(exitOf(path, '1')).toBeUndefined()
    expect(exitOf(path, '2')).toBeUndefined()
  })
})
