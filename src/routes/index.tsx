import { createFileRoute } from '@tanstack/react-router'
import type { MindMapDocument } from '../graph/model'
import { createNode } from '../graph/node-types'
import { MindMap } from '../mindmap/MindMap'

export const Route = createFileRoute('/')({
  component: Home,
})

// Centered on the world origin, where the canvas starts.
const NEW_DOCUMENT: MindMapDocument = {
  nodes: [
    {
      ...createNode(crypto.randomUUID(), 'text', { x: -100, y: -23 }),
      data: { text: 'Central idea' },
    },
  ],
  edges: [],
}

function Home() {
  return <MindMap initialDocument={NEW_DOCUMENT} />
}
