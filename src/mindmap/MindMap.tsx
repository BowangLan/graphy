import { useCallback, useRef, useState } from 'react'
import type { CanvasHandle } from '../canvas/types'
import type { HeightOf } from '../graph/layout'
import { DEFAULT_LAYOUT } from '../graph/layouts'
import type { MindMapDocument } from '../graph/model'
import * as ops from '../graph/operations'
import { MindMapWorkspace } from './MindMapWorkspace'
import { NODE_GUTTER } from './nodes/gutter'
import { useSettings } from './state/settings'
import { createMindMapStore, MindMapStoreContext } from './state/store'

const getDefaults = () => {
  const { newNodeColor, edgeType } = useSettings.getState()
  return { nodeColor: newNodeColor === 'none' ? null : newNodeColor, edgeType }
}

type Props = { initialDocument: MindMapDocument; initialPresetId?: string }

/** Creates the map's store, and shares it with everything inside. */
export function MindMap({ initialDocument, initialPresetId }: Props) {
  const canvasRef = useRef<CanvasHandle>(null)
  const heightOf = useCallback<HeightOf>((id) => {
    const size = canvasRef.current?.getItemSize(id)
    return size ? size.height - NODE_GUTTER * 2 : undefined
  }, [])
  // The store only calls heightOf when it runs an operation, never in render.
  // oxlint-disable-next-line react/refs
  const [store] = useState(() => {
    const created = createMindMapStore(initialDocument, heightOf, getDefaults)
    created
      .getState()
      .run(ops.shiftLayout({ kind: 'arrange', layout: DEFAULT_LAYOUT }))
    return created
  })
  return (
    <MindMapStoreContext value={store}>
      <MindMapWorkspace
        canvasRef={canvasRef}
        heightOf={heightOf}
        initialPresetId={initialPresetId}
      />
    </MindMapStoreContext>
  )
}
