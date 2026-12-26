import { createContext, use } from 'react'
import type { MindMapDocument } from '../../graph/model'
import { useGraph } from './store'

/** The part of the map that the view's filters leave visible. */
export const ScopedDocumentContext = createContext<MindMapDocument | null>(null)

/** What cards should count, so they agree with the layout around them. */
export function useScopedDocument() {
  const document = useGraph((graph) => graph.document)
  return use(ScopedDocumentContext) ?? document
}
