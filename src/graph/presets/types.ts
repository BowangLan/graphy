import type { MindMapDocument } from '../model'

export type GraphPreset = {
  id: string
  name: string
  description: string
  createDocument: () => MindMapDocument
}
