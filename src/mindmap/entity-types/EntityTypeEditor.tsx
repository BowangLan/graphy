import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import type { EntityTypeConfig } from '../../graph/model'
import * as ops from '../../graph/operations'
import { AppearanceFields } from '../appearance/AppearanceFields'
import { useRun } from '../state/store'

type Props = { entity: EntityTypeConfig; onRemoved: () => void }

export function EntityTypeEditor({ entity, onRemoved }: Props) {
  const run = useRun()
  const { type } = entity
  const inputId = `label-${type}`

  return (
    <div className="flex flex-col gap-3 border-t border-border p-2.5">
      <div className="flex flex-col gap-1">
        <label htmlFor={inputId} className="text-sm font-medium text-muted">
          Name
        </label>
        <Input
          id={inputId}
          value={entity.label}
          onChange={(event) =>
            run(ops.updateEntityType(type, { label: event.target.value }))
          }
        />
      </div>

      <AppearanceFields
        appearance={entity}
        onChange={(change) => run(ops.updateEntityType(type, change))}
      />

      <div className="flex justify-end pt-1">
        <Button
          variant="danger"
          size="small"
          onClick={() => {
            run(ops.removeEntityType(type))
            onRemoved()
          }}
        >
          Remove type
        </Button>
      </div>
    </div>
  )
}
