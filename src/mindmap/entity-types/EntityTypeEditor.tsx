import { GraphColumnControls } from './GraphColumnControls'
import { GroupingSelect } from './GroupingSelect'
import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import type { EntityTypeConfig } from '../../graph/model'
import * as ops from '../../graph/operations'
import { AppearanceFields } from '../appearance/AppearanceFields'
import { useRun } from '../state/store'

type Props = { entity: EntityTypeConfig; onRemoved: () => void }

export function EntityTypeEditor({ entity, onRemoved }: Props) {
  const run = useRun()
  const { type } = entity

  return (
    <div className="flex flex-col gap-3">
      <Field label="Name">
        <Input
          value={entity.label}
          onChange={(event) =>
            run(ops.updateEntityType(type, { label: event.target.value }))
          }
        />
      </Field>

      <AppearanceFields
        appearance={entity}
        onChange={(change) => run(ops.updateEntityType(type, change))}
      />

      <GroupingSelect
        entity={entity}
        value={entity.defaultGroupBy}
        onChange={(key) =>
          run(ops.updateEntityType(type, { defaultGroupBy: key ?? null }))
        }
      />
      <GraphColumnControls entity={entity} />

      <div className="flex justify-end border-t border-border pt-2.5">
        <Button
          variant="danger"
          size="small"
          onClick={() => {
            run(ops.removeEntityType(type))
            onRemoved()
          }}
        >
          Remove Type
        </Button>
      </div>
    </div>
  )
}
