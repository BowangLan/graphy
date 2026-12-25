import { createFileRoute } from '@tanstack/react-router'
import { MindMap } from '../mindmap/MindMap'
import type { MindMapDocument } from '../mindmap/types'

export const Route = createFileRoute('/')({
  component: Home,
})

// Centered on the world origin, where the canvas starts.
const NEW_DOCUMENT: MindMapDocument = {
  nodes: [
    {
      id: 'root',
      type: 'text',
      x: -100,
      y: -23,
      data: { text: 'Central idea' },
    },
  ],
  edges: [],
}

function Home() {
  return <MindMap initialDocument={NEW_DOCUMENT} />
}
