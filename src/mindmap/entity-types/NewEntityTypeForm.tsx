import { memo, useCallback, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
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

type EntityTypeDraft = Pick<EntityTypeConfig, 'label' | 'color' | 'icon'>

const INITIAL_DRAFT: EntityTypeDraft = {
  label: '',
  color: 'blue',
  icon: 'tag',
}

type Props = {
  onCreated: () => void
  onCancel: () => void
}

export const NewEntityTypeForm = memo(function NewEntityTypeForm({
  onCreated,
  onCancel,
}: Props) {
  const store = useMindMapStore()
  const [draft, setDraft] = useState<EntityTypeDraft>(INITIAL_DRAFT)

  const changeColor = useCallback(
    (color: NodeColor) => setDraft((current) => ({ ...current, color })),
    [],
  )
  const changeIcon = useCallback(
    (icon: IconName) => setDraft((current) => ({ ...current, icon })),
    [],
  )

  const create = () => {
    const label = draft.label.trim()
    if (!label) return
    const { graph, run } = store.getState()
    const type = getUnusedType(label, graph.document.entityTypes ?? [])
    if (
      run(
        ops.addEntityType({
          ...draft,
          type,
          label,
          colorMode: 'left',
          attributes: [],
        }),
      )
    ) {
      setDraft(INITIAL_DRAFT)
      onCreated()
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Field label="Name">
        <Input
          autoFocus
          placeholder="e.g. Repository, Metric, Cluster…"
          value={draft.label}
          onChange={(event) => {
            const label = event.target.value
            setDraft((current) => ({ ...current, label }))
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              create()
            }
          }}
        />
      </Field>
      <ColorPicker value={draft.color} onValueChange={changeColor} />
      <IconPicker value={draft.icon} onValueChange={changeIcon} />
      <div className="flex justify-end gap-1.5 border-t border-border pt-2.5">
        <Button size="small" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="small"
          onClick={create}
          disabled={!draft.label.trim()}
        >
          Add Type
        </Button>
      </div>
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
