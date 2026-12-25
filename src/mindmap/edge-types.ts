import type { Anchor } from '../graph/geometry'
import type { EdgeType } from '../graph/model'

export type EdgeSpec = {
  /** World-space path, used for both drawing and hit testing. */
  getPath: (from: Anchor, to: Anchor) => Path2D
}

export const edgeTypes: Record<EdgeType, EdgeSpec> = {
  curve: {
    getPath(from, to) {
      const distance = Math.hypot(
        to.point.x - from.point.x,
        to.point.y - from.point.y,
      )
      const reach = Math.min(120, distance / 2)
      const path = new Path2D()
      path.moveTo(from.point.x, from.point.y)
      path.bezierCurveTo(
        from.point.x + from.direction.x * reach,
        from.point.y + from.direction.y * reach,
        to.point.x + to.direction.x * reach,
        to.point.y + to.direction.y * reach,
        to.point.x,
        to.point.y,
      )
      return path
    },
  },
}
