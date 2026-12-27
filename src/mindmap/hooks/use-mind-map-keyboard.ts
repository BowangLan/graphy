import type { Point } from '../../geometry'
import { isEntityNode } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { countRibbonPaths, getEntityTypeLabel } from '../explore/explore-helpers'
import { GRAPH_VIEW_ID, useExploreStore, type GroupSummary } from '../state/explore'
import { useSettings } from '../state/settings'
import { useMindMapStore } from '../state/store'

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

type Options = {
  /** Null when every node is visible. */
  visibleNodeIds: ReadonlySet<string> | null
  /** Where nodes are shown. */
  shown?: ops.ShownNodes
  cancelConnection: () => boolean
  revealSelection: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
  onCompare: (nodeIds: readonly string[]) => void
  onUnrollRibbon: () => void
  onExpandHops: (seedIds: readonly string[], hops: 1 | 2 | 3, direction: 'in' | 'out' | 'both') => void
  onCancelArrangePreview?: () => void
  onFocusGroup?: (group: GroupSummary) => void
  onFitAllGroups?: () => void
}

/** The mind map's keys. Those it doesn't handle are left to the canvas. */
export function useMindMapKeyboard({
  visibleNodeIds,
  shown,
  cancelConnection,
  revealSelection,
  onOpenHelp,
  onOpenSettings,
  onCompare,
  onUnrollRibbon,
  onExpandHops,
  onCancelArrangePreview,
  onFocusGroup,
  onFitAllGroups,
}: Options) {
  const store = useMindMapStore()

  const onKeyDown = (event: KeyboardEvent) => {
    // Alt on its own only traverses neighbors. Leave its other keys to the system.
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight'
    ) {
      return
    }

    const { graph, run } = store.getState()
    const { document, selection } = graph
    const explore = useExploreStore.getState()
    const lower = event.key.toLowerCase()

    // Stepwise Escape unwind (works regardless of selection state).
    if (event.key === 'Escape') {
      if (cancelConnection()) return event.preventDefault()
      if (explore.arrangePreview) {
        if (onCancelArrangePreview) onCancelArrangePreview()
        else explore.setArrangePreview(null)
      } else if (explore.summon) explore.closeSummon()
      else if (explore.pulledProxyIds.length) explore.clearProxies()
      else if (explore.unfoldedNodeId !== null) explore.setUnfoldedNode(null)
      else if (explore.activeInspection) explore.clearInspection()
      else if (
        selection?.kind === 'nodes' &&
        selection.focused &&
        useSettings.getState().focusBehavior === 'highlight'
      ) {
        // Leave a focus layout started with Ctrl/Cmd+Enter, but stay selected.
        run(ops.toggleFocus())
      } else if (explore.activeLens) explore.setActiveLens(null)
      else if (explore.workingSetIds.size) explore.clearWorkingSet()
      else if (explore.soloGroupId !== null) explore.setSoloGroupId(null)
      else if (explore.walkAnchor) explore.setWalkAnchor(null)
      else if (selection) run(ops.select(null))
      else return
      return event.preventDefault()
    }

    // Command / Ctrl chords
    if (event.ctrlKey || event.metaKey) {
      if (event.key === ',') {
        onOpenSettings()
        event.preventDefault()
        return
      }
      if (lower === 'k' && !event.shiftKey) {
        explore.openCommand('search')
        event.preventDefault()
        return
      }
      if (lower === 'n' && event.shiftKey) {
        explore.openCommand('capture')
        event.preventDefault()
        return
      }
      if (lower === 'a' && !event.shiftKey) {
        run(ops.selectAll(visibleNodeIds))
        event.preventDefault()
        return
      }
      if (lower === 'd' && !event.shiftKey && !event.altKey) {
        const selectedIds = getSelectedNodeIds(selection)
        if (selectedIds.length > 0 && !event.repeat) {
          if (run(ops.duplicateNodes(selectedIds))) revealSelection()
          event.preventDefault()
        }
        return
      }
      if (event.key === 'Enter' && !event.shiftKey && !event.altKey) {
        // Explore modes and unfolded cards own the layout while they're open.
        const canFocus =
          useSettings.getState().focusBehavior === 'highlight' &&
          explore.activeMode === null &&
          explore.unfoldedNodeId === null
        if (canFocus && !event.repeat) run(ops.toggleFocus())
        event.preventDefault()
        return
      }
      return
    }

    if (event.key === '?') {
      onOpenHelp()
      event.preventDefault()
      return
    }

    const selectedIds = getSelectedNodeIds(selection)
    const id = selectedIds.at(-1)

    // Alt+Left / Alt+Right traverses incoming/outgoing connected neighbors along edges.
    if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && id) {
      const hiddenLabels = explore.hiddenEdgeLabels
      const neighbors: string[] = []
      for (const edge of document.edges) {
        if (hiddenLabels.size > 0 && hiddenLabels.has(edge.label ?? '')) continue
        if (event.key === 'ArrowLeft' && edge.to.nodeId === id) {
          if (!visibleNodeIds || visibleNodeIds.has(edge.from.nodeId)) {
            neighbors.push(edge.from.nodeId)
          }
        } else if (event.key === 'ArrowRight' && edge.from.nodeId === id) {
          if (!visibleNodeIds || visibleNodeIds.has(edge.to.nodeId)) {
            neighbors.push(edge.to.nodeId)
          }
        }
      }
      if (neighbors.length > 0) {
        run(ops.moveSelectionTo(neighbors[0]))
        revealSelection()
      }
      // Even at a dead end, so the browser doesn't navigate away from the map.
      event.preventDefault()
      return
    }

    if (event.altKey) return

    // Global / Canvas-first single-key shortcuts (work with or without selection)
    if (lower === 'g' && !event.repeat && !event.shiftKey) {
      if (explore.stageGroups.length >= 2) {
        explore.toggleGroupRail()
        event.preventDefault()
      }
      return
    }

    if (
      (event.key === ',' || event.key === '.') &&
      !event.repeat &&
      explore.stageGroups.length >= 2 &&
      onFocusGroup
    ) {
      const groups = explore.stageGroups
      const curIdx = explore.activeGroupId ? groups.findIndex((g) => g.id === explore.activeGroupId) : -1
      const delta = event.key === ',' ? -1 : 1
      const nextIdx =
        curIdx === -1 ? (delta > 0 ? 0 : groups.length - 1) : (curIdx + delta + groups.length) % groups.length
      const target = groups[nextIdx]
      if (target) {
        explore.setActiveGroupId(target.id)
        onFocusGroup(target)
      }
      event.preventDefault()
      return
    }

    if (/^[0-9]$/.test(event.key) && !event.repeat && !event.shiftKey && explore.stageGroups.length >= 2) {
      if (event.key === '0') {
        explore.setActiveGroupId(null)
        onFitAllGroups?.()
        event.preventDefault()
        return
      }
      const idx = Number(event.key) - 1
      const target = explore.stageGroups[idx]
      if (target && onFocusGroup) {
        explore.setActiveGroupId(target.id)
        onFocusGroup(target)
        event.preventDefault()
      }
      return
    }

    if (lower === 'e' && !event.repeat) {
      explore.cycleCurtainMode()
      event.preventDefault()
      return
    }

    if (lower === 'm' && !event.repeat) {
      if (selectedIds.length >= 2 && selectedIds.length <= 5) {
        onCompare(selectedIds)
      } else {
        explore.setRadarMode(explore.radarMode === 'open' ? 'closed' : 'open')
      }
      event.preventDefault()
      return
    }

    if (lower === 'u' && !event.repeat) {
      if (explore.activeMode?.kind === 'ribbon' || selectedIds.length === 2) {
        onUnrollRibbon()
        event.preventDefault()
      }
      return
    }

    if (lower === 't' && !event.repeat) {
      const selectedNode = id ? document.nodes.find((node) => node.id === id) : undefined
      if (explore.activeMode?.kind === 'sheet') {
        const currentType = explore.activeMode.entityType
        if (selectedNode && isEntityNode(selectedNode) && selectedNode.type !== currentType) {
          explore.openOrSelectSheetView(
            selectedNode.type,
            getEntityTypeLabel(document, selectedNode.type),
            document.entityTypes?.find((entry) => entry.type === selectedNode.type)?.defaultGroupBy,
          )
        } else {
          explore.selectView(GRAPH_VIEW_ID)
        }
        event.preventDefault()
        return
      }
      if (selectedNode && isEntityNode(selectedNode)) {
        explore.openOrSelectSheetView(
          selectedNode.type,
          getEntityTypeLabel(document, selectedNode.type),
          document.entityTypes?.find((entry) => entry.type === selectedNode.type)?.defaultGroupBy,
        )
        event.preventDefault()
        return
      }
    }

    if (event.key === '[' || event.key === ']') {
      const dir = event.key === '[' ? -1 : 1
      if (explore.activeMode?.kind === 'gravity') {
        explore.setActiveMode((prev) => {
          if (prev?.kind !== 'gravity') return prev
          const nextDepth = Math.max(0, Math.min(3, prev.hopDepth + dir)) as 0 | 1 | 2 | 3
          return { ...prev, hopDepth: nextDepth }
        })
        event.preventDefault()
        return
      }
      if (
        explore.activeMode?.kind === 'ribbon' &&
        explore.activeMode.mode === 'paths' &&
        explore.activeMode.seedIds.length >= 2
      ) {
        explore.stepRibbon(dir, countRibbonPaths(document, explore.activeMode, explore))
        event.preventDefault()
        return
      }
      if (selectedIds.length > 0) {
        onExpandHops(selectedIds, 1, dir < 0 ? 'in' : 'out')
        event.preventDefault()
        return
      }
      return
    }

    if (!selection) return

    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!event.repeat) run(ops.deleteSelection())
      event.preventDefault()
      return
    }

    if (!id) return

    if (lower === 'i' && !event.repeat && selectedIds.length === 1) {
      const node = document.nodes.find((candidate) => candidate.id === id)
      if (node && isEntityNode(node)) {
        explore.toggleUnfoldedNode(id)
        event.preventDefault()
      }
      return
    }

    if (lower === 'c' && !event.repeat && selectedIds.length === 1) {
      explore.openSummon({ sourceId: id, portId: 'right', direction: 'out' })
      event.preventDefault()
      return
    }

    if (lower === 'p' && !event.repeat && selectedIds.length > 0) {
      explore.togglePinNodes(selectedIds)
      event.preventDefault()
      return
    }

    // Adding applies to one node, and once per key press.
    const canAdd = selectedIds.length === 1 && !event.repeat

    if (event.key === 'Tab' && !event.shiftKey) {
      if (canAdd && run(ops.addChild(id))) revealSelection()
    } else if (event.key === 'Enter' && !event.shiftKey) {
      if (canAdd && run(ops.addSibling(id))) revealSelection()
    } else if (ARROWS[event.key]) {
      if (run(ops.selectInDirection(ARROWS[event.key], visibleNodeIds ?? undefined, shown))) {
        revealSelection()
      }
    } else {
      return
    }
    event.preventDefault()
  }

  const onSpaceTap = () => {
    const { graph, run } = store.getState()
    const selectedIds = getSelectedNodeIds(graph.selection)
    if (selectedIds.length !== 1) return
    const id = selectedIds[0]
    const node = graph.document.nodes.find((candidate) => candidate.id === id)
    if (!node) return
    if (isEntityNode(node)) {
      useExploreStore.getState().toggleUnfoldedNode(id)
    } else if (run(ops.edit(id))) {
      revealSelection()
    }
  }

  return { onKeyDown, onSpaceTap }
}
