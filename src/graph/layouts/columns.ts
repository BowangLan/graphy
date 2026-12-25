import type { Layout } from './types'

/** Leaves room for edges and their labels. */
const COLUMN_GAP = 160
const ROW_GAP = 20

/** One column per type, side by side and centered on the same line. */
export const columnsLayout: Layout = (groups) => {
  let x = 0
  return groups.map((group) => {
    const left = x
    x += Math.max(...group.map(({ width }) => width)) + COLUMN_GAP

    const height = group.reduce(
      (total, size) => total + size.height + ROW_GAP,
      -ROW_GAP,
    )
    let y = -height / 2
    return group.map((size) => {
      const top = y
      y += size.height + ROW_GAP
      return { x: left, y: top }
    })
  })
}
