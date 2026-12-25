import { memo } from 'react'
import { Select } from '../../components/ui/select'
import { GRAPH_PRESETS } from '../../graph/presets'

const PRESET_OPTIONS = GRAPH_PRESETS.map((preset) => ({
  value: preset.id,
  label: preset.name,
}))

type Props = { value: string; onValueChange: (presetId: string) => void }

export const PresetSelect = memo(function PresetSelect({
  value,
  onValueChange,
}: Props) {
  return (
    <Select
      aria-label="Graph Preset"
      options={PRESET_OPTIONS}
      value={value}
      onValueChange={onValueChange}
      className="w-44"
    />
  )
})
