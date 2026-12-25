import { createFileRoute } from '@tanstack/react-router'
import { DEFAULT_PRESET_ID, GRAPH_PRESETS } from '../graph/presets'
import { MindMap } from '../mindmap/MindMap'

export const Route = createFileRoute('/')({
  component: Home,
})

const INITIAL_PRESET = GRAPH_PRESETS[0]
const INITIAL_DOCUMENT = INITIAL_PRESET.createDocument()

function Home() {
  return (
    <MindMap
      initialDocument={INITIAL_DOCUMENT}
      initialPresetId={DEFAULT_PRESET_ID}
    />
  )
}
