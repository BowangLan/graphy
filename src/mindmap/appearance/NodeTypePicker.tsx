import { memo, useMemo, type ReactNode } from 'react'
import { ChoiceGroup } from '../../components/ui/choice-group'
import type { EntityTypeConfig, NodeType } from '../../graph/model'
import { getNodeColor } from './colors'
import { NodeTypeOption } from './NodeTypeOption'

type Option = { value: NodeType; label: string; content: ReactNode }

const NOTE_OPTION: Option = {
  value: 'text',
  label: 'Note',
  content: <NodeTypeOption icon="text" label="Note" />,
}

type Props = {
  entityTypes: readonly EntityTypeConfig[]
  value: NodeType
  onValueChange: (value: NodeType) => void
}

export const NodeTypePicker = memo(function NodeTypePicker({
  entityTypes,
  value,
  onValueChange,
}: Props) {
  const options = useMemo<Option[]>(
    () => [
      ...entityTypes.map((entity) => ({
        value: entity.type,
        label: entity.label,
        content: (
          <NodeTypeOption
            icon={entity.icon}
            color={getNodeColor(entity)}
            label={entity.label}
          />
        ),
      })),
      NOTE_OPTION,
    ],
    [entityTypes],
  )

  return (
    <ChoiceGroup
      label="Entity Type"
      options={options}
      value={value}
      onValueChange={onValueChange}
      className="grid grid-cols-2"
      optionClassName="justify-start border-border data-checked:border-foreground"
    />
  )
})
