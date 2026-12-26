import { stopAll } from '@anaarsonist/ruido'
import { useEffect, useRef } from 'react'
import type { GraphState } from '../../graph/state'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useMindMapStore } from '../state/store'
import { playSound } from './player'
import type { Cue } from './preferences'

export function graphCue(next: GraphState, prev: GraphState): Cue | undefined {
  const { nodes, edges } = next.document
  if (nodes.length > prev.document.nodes.length) return 'create'
  if (nodes.length < prev.document.nodes.length) return 'remove'
  if (edges.length > prev.document.edges.length) return 'connect'
  if (edges.length < prev.document.edges.length) return 'disconnect'
  if (next.editing?.id !== prev.editing?.id)
    return next.editing ? 'edit' : 'finish'

  const selection = next.selection
  if (!selection || selection === prev.selection) return
  if (selection.kind === 'edge') {
    if (prev.selection?.kind !== 'edge' || prev.selection.id !== selection.id)
      return 'edge'
  } else if (!selection.boxed) {
    const before = prev.selection
    if (
      before?.kind !== 'nodes' ||
      before.ids.length !== selection.ids.length ||
      selection.ids.some((id, index) => id !== before.ids[index])
    )
      return 'select'
  }
}

export function useMapSounds() {
  const store = useMindMapStore()
  useEffect(() => {
    const unsubscribeGraph = store.subscribe((next, prev) => {
      const cue = graphCue(next.graph, prev.graph)
      if (cue) playSound(cue)
    })
    const unsubscribeSettings = useSettings.subscribe((next, prev) => {
      if (!next.sounds && prev.sounds) stopAll()
      else if (next.soundEvents === prev.soundEvents) playSound('change')
    })
    const unsubscribeExplore = useExploreStore.subscribe((next, prev) => {
      if (next.activeViewId !== prev.activeViewId) playSound('view')
      else if (next.arrangePreview !== prev.arrangePreview) playSound('layout')
      else if (next.activeInspection?.kind !== prev.activeInspection?.kind)
        playSound('inspection')
      else if (next.unfoldedNodeId !== prev.unfoldedNodeId) {
        playSound(next.unfoldedNodeId ? 'expand' : 'collapse')
      }
    })
    return () => {
      unsubscribeGraph()
      unsubscribeSettings()
      unsubscribeExplore()
    }
  }, [store])
}

export function usePopupSound(open: boolean) {
  const previous = useRef(open)
  useEffect(() => {
    if (previous.current !== open) playSound(open ? 'open' : 'close')
    previous.current = open
  }, [open])
}
