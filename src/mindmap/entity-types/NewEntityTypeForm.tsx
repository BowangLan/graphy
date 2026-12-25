import { memo, useCallback, type Dispatch, type SetStateAction } from 'react'
import { Button } from '../../components/ui/button'
import { PlusIcon } from '../../components/ui/icons'
import { Input } from '../../components/ui/input'
import {
  createEntityNodeType,
  type EntityNodeType,
  type EntityTypeConfig,
  type NodeColor,
} from '../../graph/model'
import * as ops from '../../graph/operations'
import type { IconName } from '../../icons/names'
import { ColorPicker } from '../appearance/ColorPicker'
import { IconPicker } from '../appearance/IconPicker'
import { useMindMapStore } from '../state/store'

export type EntityTypeDraft = Pick<EntityTypeConfig, 'label' | 'color' | 'icon'>

type Props = {
  draft: EntityTypeDraft
  onDraftChange: Dispatch<SetStateAction<EntityTypeDraft>>
  onCreated: (type: EntityNodeType) => void
}

export const NewEntityTypeForm = memo(function NewEntityTypeForm({
  draft,
  onDraftChange,
  onCreated,
}: Props) {
  const store = useMindMapStore()

  const changeColor = useCallback(
    (color: NodeColor) => onDraftChange((current) => ({ ...current, color })),
    [onDraftChange],
  )
  const changeIcon = useCallback(
    (icon: IconName) => onDraftChange((current) => ({ ...current, icon })),
    [onDraftChange],
  )

  const create = () => {
    const label = draft.label.trim()
    if (!label) return
    const { graph, run } = store.getState()
    const type = getUnusedType(label, graph.document.entityTypes ?? [])
    if (run(ops.addEntityType({ ...draft, type, label, colorMode: 'left' }))) {
      onDraftChange((current) => ({ ...current, label: '' }))
      onCreated(type)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base font-medium text-foreground">New entity type</h3>
      <div className="flex gap-1.5">
        <Input
          aria-label="New entity type name"
          placeholder="e.g. Repository, Metric, Cluster…"
          value={draft.label}
          onChange={(event) => {
            const label = event.target.value
            onDraftChange((current) => ({ ...current, label }))
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              create()
            }
          }}
        />
        <Button
          variant="primary"
          onClick={create}
          disabled={!draft.label.trim()}
        >
          <PlusIcon />
          Add
        </Button>
      </div>
      <ColorPicker value={draft.color} onValueChange={changeColor} />
      <IconPicker value={draft.icon} onValueChange={changeIcon} />
    </div>
  )
})

/** Adds a number when another entity type already uses the name. */
function getUnusedType(
  label: string,
  entityTypes: readonly EntityTypeConfig[],
): EntityNodeType {
  const base = createEntityNodeType(label)
  let type = base
  let suffix = 2
  while (entityTypes.some((entry) => entry.type === type)) {
    type = `${base}-${suffix++}`
  }
  return type
}
