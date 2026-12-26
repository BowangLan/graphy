import { Radar } from 'lucide-react'
import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import type { Camera } from '../../canvas/camera'
import type { CanvasHandle } from '../../canvas/types'
import { Button } from '../../components/ui/button'
import { CloseIcon } from '../../components/ui/icons'
import { Tooltip } from '../../components/ui/tooltip'
import type { Point, Rect } from '../../geometry'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import { getSelectedNodeIds } from '../../graph/state'
import type { Placement } from '../hooks/use-explore-controller'
import { readChromeTokens } from '../overlays/tokens'
import { useExploreStore } from '../state/explore'
import { useMindMapStore } from '../state/store'

const RADAR_WIDTH = 160
const RADAR_HEIGHT = 104
const RADAR_PAD = 8
const AUTO_COLLAPSE_COVERAGE = 0.88

export type SpatialRadarProps = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** The nodes on the canvas, where they're shown. */
  placementRef: RefObject<Placement | null>
  activeEdgeIds?: ReadonlySet<string> | null
  workingSetIds?: ReadonlySet<string> | null
  dimmedIds?: ReadonlySet<string> | null
  /** Optional monotonically increasing camera version ref polled on store/effect updates. */
  cameraVersionRef?: RefObject<number>
  /** Imperative 60fps repaint registration invoked by the canvas camera listener. */
  onRegisterRepaint?: (fn: () => void) => void
  /** When true, omits fixed positioning so a parent dock can stack GroupRail above it. */
  embedded?: boolean
}

type RadarTransform = {
  worldBounds: Rect
  scale: number
  offsetX: number
  offsetY: number
}

type DragState =
  | { kind: 'pan' }
  | { kind: 'zoom-box'; start: Point; current: Point }

function computeViewportWorldRect(camera: Camera, viewport: { width: number; height: number }): Rect {
  const zoom = Math.max(camera.zoom, 0.01)
  return {
    x: -camera.x / zoom,
    y: -camera.y / zoom,
    width: viewport.width / zoom,
    height: viewport.height / zoom,
  }
}

function computeBoundsCoverage(graphBounds: Rect, viewportWorld: Rect): number {
  const area = graphBounds.width * graphBounds.height
  if (area <= 0) return 1
  const ix1 = Math.max(graphBounds.x, viewportWorld.x)
  const iy1 = Math.max(graphBounds.y, viewportWorld.y)
  const ix2 = Math.min(
    graphBounds.x + graphBounds.width,
    viewportWorld.x + viewportWorld.width,
  )
  const iy2 = Math.min(
    graphBounds.y + graphBounds.height,
    viewportWorld.y + viewportWorld.height,
  )
  if (ix2 <= ix1 || iy2 <= iy1) return 0
  return ((ix2 - ix1) * (iy2 - iy1)) / area
}

function computeRadarTransform(graphBounds: Rect): RadarTransform {
  const padX = Math.max(60, graphBounds.width * 0.1)
  const padY = Math.max(60, graphBounds.height * 0.1)
  const worldBounds: Rect = {
    x: graphBounds.x - padX,
    y: graphBounds.y - padY,
    width: Math.max(1, graphBounds.width + padX * 2),
    height: Math.max(1, graphBounds.height + padY * 2),
  }

  const innerW = RADAR_WIDTH - RADAR_PAD * 2
  const innerH = RADAR_HEIGHT - RADAR_PAD * 2
  const scale = Math.min(innerW / worldBounds.width, innerH / worldBounds.height)
  const offsetX =
    RADAR_PAD + (innerW - worldBounds.width * scale) / 2 - worldBounds.x * scale
  const offsetY =
    RADAR_PAD +
    (innerH - worldBounds.height * scale) / 2 -
    worldBounds.y * scale

  return { worldBounds, scale, offsetX, offsetY }
}

function radarToWorld(transform: RadarTransform, point: Point): Point {
  return {
    x: (point.x - transform.offsetX) / transform.scale,
    y: (point.y - transform.offsetY) / transform.scale,
  }
}

function worldToRadar(transform: RadarTransform, point: Point): Point {
  return {
    x: point.x * transform.scale + transform.offsetX,
    y: point.y * transform.scale + transform.offsetY,
  }
}

/**
 * Auto-collapsing 160x104px monochrome canvas Structural Radar.
 *
 * Reads graph state directly from `useMindMapStore()` without forcing
 * `MindMapWorkspace` to subscribe to `nodes`, and repaints imperatively at
 * 60fps via `onRegisterRepaint`.
 */
export const SpatialRadar = memo(function SpatialRadar({
  canvasRef,
  heightOf,
  placementRef,
  activeEdgeIds,
  workingSetIds,
  dimmedIds,
  onRegisterRepaint,
  embedded = false,
}: SpatialRadarProps) {
  const store = useMindMapStore()
  const radarMode = useExploreStore((s) => s.radarMode)
  const setRadarMode = useExploreStore((s) => s.setRadarMode)

  const [isAutoCollapsed, setIsAutoCollapsed] = useState(false)
  const radarCanvasRef = useRef<HTMLCanvasElement>(null)
  const transformRef = useRef<RadarTransform | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const rafRef = useRef(0)

  const propsRef = useRef({
    heightOf,
    activeEdgeIds,
    workingSetIds,
    dimmedIds,
    radarMode,
  })

  const isCollapsed =
    radarMode === 'closed' || (radarMode === 'auto' && isAutoCollapsed)

  const paint = useCallback(() => {
    const handle = canvasRef.current
    if (!handle) return

    const {
      heightOf: hOf,
      activeEdgeIds: activeEdges,
      workingSetIds: pinnedIds,
      dimmedIds: dimmed,
      radarMode: mode,
    } = propsRef.current

    const { document, selection } = store.getState().graph
    const { edges } = document
    const placement = placementRef.current
    const nodes = placement?.nodes ?? []
    const camera = handle.getCamera()
    const viewport = handle.getViewportSize()
    if (viewport.width <= 0 || viewport.height <= 0) return

    const nodeRects = new Map<string, Rect>()
    const rectList: Rect[] = []
    for (const node of nodes) {
      const rect = getNodeRect(node, hOf, placement?.widthOf)
      nodeRects.set(node.id, rect)
      rectList.push(rect)
    }

    const graphBounds =
      rectList.length > 0
        ? boundsOf(rectList)
        : { x: -200, y: -120, width: 400, height: 240 }
    const viewportWorld = computeViewportWorldRect(camera, viewport)

    // Evaluate auto-collapse threshold (>= 88% of graph fits inside viewport).
    const coverage =
      rectList.length === 0
        ? 1
        : computeBoundsCoverage(graphBounds, viewportWorld)
    const shouldAutoCollapse = coverage >= AUTO_COLLAPSE_COVERAGE
    setIsAutoCollapsed((prev) =>
      prev === shouldAutoCollapse ? prev : shouldAutoCollapse,
    )

    if (mode === 'closed' || (mode === 'auto' && shouldAutoCollapse)) {
      transformRef.current = null
      return
    }

    const canvas = radarCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
    const targetW = Math.round(RADAR_WIDTH * dpr)
    const targetH = Math.round(RADAR_HEIGHT * dpr)
    if (canvas.width !== targetW) canvas.width = targetW
    if (canvas.height !== targetH) canvas.height = targetH

    const tokens = readChromeTokens(canvas)
    const transform = computeRadarTransform(graphBounds)
    transformRef.current = transform

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = tokens.surface
    ctx.fillRect(0, 0, RADAR_WIDTH, RADAR_HEIGHT)

    // 1. Structural edges
    for (const edge of edges) {
      const fromRect = nodeRects.get(edge.from.nodeId)
      const toRect = nodeRects.get(edge.to.nodeId)
      if (!fromRect || !toRect) continue
      const isActive = Boolean(activeEdges?.has(edge.id))
      const fromPt = worldToRadar(transform, {
        x: fromRect.x + fromRect.width / 2,
        y: fromRect.y + fromRect.height / 2,
      })
      const toPt = worldToRadar(transform, {
        x: toRect.x + toRect.width / 2,
        y: toRect.y + toRect.height / 2,
      })
      ctx.save()
      ctx.strokeStyle = isActive ? tokens.foreground : tokens.border
      ctx.lineWidth = isActive ? 1 : 0.75
      ctx.globalAlpha = isActive ? 0.9 : 0.6
      ctx.beginPath()
      ctx.moveTo(fromPt.x, fromPt.y)
      ctx.lineTo(toPt.x, toPt.y)
      ctx.stroke()
      ctx.restore()
    }

    // 2. Nodes (0px crisp rectangles)
    const selectedSet = new Set(getSelectedNodeIds(selection))
    for (const node of nodes) {
      const rect = nodeRects.get(node.id)
      if (!rect) continue
      const tl = worldToRadar(transform, { x: rect.x, y: rect.y })
      const rw = Math.max(3, rect.width * transform.scale)
      const rh = Math.max(2, rect.height * transform.scale)

      const isSelected = selectedSet.has(node.id)
      const isPinned = Boolean(pinnedIds?.has(node.id))
      const isDimmed = Boolean(dimmed?.has(node.id))

      ctx.save()
      if (isSelected || isPinned) {
        ctx.fillStyle = tokens.foreground
        ctx.globalAlpha = 1
      } else if (isDimmed) {
        ctx.fillStyle = tokens.border
        ctx.globalAlpha = 0.4
      } else {
        const accent =
          node.appearance.colorMode !== 'none'
            ? tokens.nodeColor(node.appearance.color)
            : undefined
        ctx.fillStyle = accent ?? tokens.muted
        ctx.globalAlpha = accent ? 0.85 : 0.7
      }
      ctx.fillRect(tl.x, tl.y, rw, rh)
      ctx.restore()
    }

    // 3. Viewport frame indicator
    const vpTl = worldToRadar(transform, {
      x: viewportWorld.x,
      y: viewportWorld.y,
    })
    const vpW = viewportWorld.width * transform.scale
    const vpH = viewportWorld.height * transform.scale

    ctx.save()
    ctx.fillStyle = tokens.foreground
    ctx.globalAlpha = 0.08
    ctx.fillRect(vpTl.x, vpTl.y, vpW, vpH)
    ctx.globalAlpha = 1
    ctx.strokeStyle = tokens.foreground
    ctx.lineWidth = 1
    ctx.strokeRect(vpTl.x, vpTl.y, vpW, vpH)
    ctx.restore()

    // 4. Shift+Drag Zoom Box
    const drag = dragRef.current
    if (drag?.kind === 'zoom-box') {
      const bx = Math.min(drag.start.x, drag.current.x)
      const by = Math.min(drag.start.y, drag.current.y)
      const bw = Math.abs(drag.current.x - drag.start.x)
      const bh = Math.abs(drag.current.y - drag.start.y)
      ctx.save()
      ctx.fillStyle = tokens.foreground
      ctx.globalAlpha = 0.12
      ctx.fillRect(bx, by, bw, bh)
      ctx.globalAlpha = 1
      ctx.strokeStyle = tokens.foreground
      ctx.lineWidth = 1
      ctx.setLineDash([3, 2])
      ctx.strokeRect(bx, by, bw, bh)
      ctx.restore()
    }
  }, [canvasRef, placementRef, store])

  const schedulePaint = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(paint)
  }, [paint])

  useEffect(() => {
    onRegisterRepaint?.(schedulePaint)
    const unsubscribe = store.subscribe(schedulePaint)
    window.addEventListener('resize', schedulePaint)
    schedulePaint()
    return () => {
      unsubscribe()
      window.removeEventListener('resize', schedulePaint)
      cancelAnimationFrame(rafRef.current)
    }
  }, [onRegisterRepaint, schedulePaint, store])

  useEffect(() => {
    propsRef.current = {
      heightOf,
      activeEdgeIds,
      workingSetIds,
      dimmedIds,
      radarMode,
    }
    schedulePaint()
  }, [
    isCollapsed,
    heightOf,
    radarMode,
    activeEdgeIds,
    workingSetIds,
    dimmedIds,
    schedulePaint,
  ])

  const toLocalPoint = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(RADAR_WIDTH, event.clientX - rect.left)),
      y: Math.max(0, Math.min(RADAR_HEIGHT, event.clientY - rect.top)),
    }
  }

  const panCameraToRadarPoint = useCallback(
    (localPoint: Point) => {
      const handle = canvasRef.current
      const transform = transformRef.current
      if (!handle || !transform) return
      const worldPoint = radarToWorld(transform, localPoint)
      const camera = handle.getCamera()
      const viewport = handle.getViewportSize()
      handle.setCamera({
        x: viewport.width / 2 - worldPoint.x * camera.zoom,
        y: viewport.height / 2 - worldPoint.y * camera.zoom,
        zoom: camera.zoom,
      })
      paint()
    },
    [canvasRef, paint],
  )

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = toLocalPoint(event)
    if (event.shiftKey) {
      dragRef.current = { kind: 'zoom-box', start: point, current: point }
      paint()
    } else {
      dragRef.current = { kind: 'pan' }
      panCameraToRadarPoint(point)
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag) return
    event.stopPropagation()
    const point = toLocalPoint(event)
    if (drag.kind === 'zoom-box') {
      drag.current = point
      paint()
    } else {
      panCameraToRadarPoint(point)
    }
  }

  const finishDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag) return
    event.stopPropagation()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null

    if (drag.kind === 'zoom-box') {
      const transform = transformRef.current
      const handle = canvasRef.current
      const bw = Math.abs(drag.current.x - drag.start.x)
      const bh = Math.abs(drag.current.y - drag.start.y)
      if (transform && handle && (bw >= 4 || bh >= 4)) {
        const p1 = radarToWorld(transform, {
          x: Math.min(drag.start.x, drag.current.x),
          y: Math.min(drag.start.y, drag.current.y),
        })
        const p2 = radarToWorld(transform, {
          x: Math.max(drag.start.x, drag.current.x),
          y: Math.max(drag.start.y, drag.current.y),
        })
        handle.fit({
          x: p1.x,
          y: p1.y,
          width: Math.max(20, p2.x - p1.x),
          height: Math.max(20, p2.y - p1.y),
        })
      }
      paint()
    }
  }

  if (isCollapsed) {
    return (
      <div
        className={
          embedded
            ? 'border border-border bg-surface'
            : 'fixed bottom-4 left-4 z-10 border border-border bg-surface'
        }
      >
        <Tooltip label="Structural Radar (M)">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Structural Radar"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setRadarMode('open')}
          >
            <Radar className="size-3.5" aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
    )
  }

  return (
    <div
      className={
        embedded
          ? 'group relative border border-border bg-surface select-none'
          : 'group fixed bottom-4 left-4 z-10 border border-border bg-surface select-none'
      }
      aria-label="Structural Radar"
    >
      <canvas
        ref={radarCanvasRef}
        width={RADAR_WIDTH}
        height={RADAR_HEIGHT}
        className="block h-[104px] w-[160px] cursor-crosshair touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      />
      <Tooltip label="Close Structural Radar (M)">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close Structural Radar"
          className="absolute top-1 right-1 size-5 border border-border bg-surface opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setRadarMode('closed')}
        >
          <CloseIcon className="size-3" />
        </Button>
      </Tooltip>
    </div>
  )
})
