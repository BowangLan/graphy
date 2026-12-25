import type { Point } from '../../geometry'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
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
  cancelConnection: () => boolean
  revealSelection: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
}

/** The mind map's keys. Those it doesn't handle are left to the canvas. */
export function useMindMapKeyboard({
  visibleNodeIds,
  cancelConnection,
  revealSelection,
  onOpenHelp,
  onOpenSettings,
}: Options) {
  const store = useMindMapStore()

  const onKeyDown = (event: KeyboardEvent) => {
    const { graph, run } = store.getState()
    const { selection } = graph

    if (event.key === 'Escape' && cancelConnection()) {
      event.preventDefault()
      return
    }
    if (event.ctrlKey || event.metaKey) {
      if (event.key === ',') {
        onOpenSettings()
        event.preventDefault()
        return
      }
      if (event.key.toLowerCase() !== 'a' || event.shiftKey) return
      run(ops.selectAll())
      event.preventDefault()
      return
    }
    if (event.key === '?') {
      onOpenHelp()
      event.preventDefault()
      return
    }
    if (!selection) return

    if (event.key === 'Escape') {
      run(ops.select(null))
      event.preventDefault()
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!event.repeat) run(ops.deleteSelection())
      event.preventDefault()
      return
    }

    // With several nodes selected, arrows continue from the latest one.
    const selectedIds = getSelectedNodeIds(selection)
    const id = selectedIds.at(-1)
    if (!id) return
    // Adding applies to one node, and once per key press.
    const canAdd = selectedIds.length === 1 && !event.repeat

    if (event.key === 'Tab' && !event.shiftKey) {
      if (canAdd && run(ops.addChild(id))) revealSelection()
    } else if (event.key === 'Enter' && !event.shiftKey) {
      if (canAdd && run(ops.addSibling(id))) revealSelection()
    } else if (ARROWS[event.key]) {
      if (
        run(
          ops.selectInDirection(
            ARROWS[event.key],
            visibleNodeIds ?? undefined,
          ),
        )
      ) {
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
    if (run(ops.edit(selectedIds[0]))) revealSelection()
  }

  return { onKeyDown, onSpaceTap }
}
