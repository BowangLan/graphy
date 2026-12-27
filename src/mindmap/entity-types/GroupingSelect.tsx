import { getAttributes } from '../../graph/attributes'
import { Field } from '../../components/ui/field'
import { Select } from '../../components/ui/select'
import type { EntityTypeConfig } from '../../graph/model'
import { getTypePropertyStats } from '../../graph/queries'
import { useGraph } from '../state/store'

type Props = {
  entity: EntityTypeConfig
  value: string | null | undefined
  onChange: (key: string | null | undefined) => void
  inherit?: boolean
  inheritedGroupBy?: string | null
}

export function GroupingSelect({
  entity,
  value,
  onChange,
  inherit,
  inheritedGroupBy = entity.defaultGroupBy,
}: Props) {
  const doc = useGraph((graph) => graph.document)
  const keys = new Set(
    getTypePropertyStats(doc, entity.type).map((stat) => stat.key),
  )
  for (const rule of getAttributes(entity)) keys.add(rule.key)
  if (value) keys.add(value)
  const options = [
    ...(inherit
      ? [
          {
            value: 'default',
            label: `Default (${inheritedGroupBy ?? 'None'})`,
          },
        ]
      : []),
    { value: 'none', label: 'None' },
    ...Array.from(keys, (key) => ({ value: 'key:' + key, label: key })),
  ]
  return (
    <Field label={inherit ? 'Group By' : 'Default Grouping'}>
      <Select
        options={options}
        value={
          inherit && value === undefined
            ? 'default'
            : value
              ? 'key:' + value
              : 'none'
        }
        onValueChange={(next) =>
          onChange(
            next === 'default'
              ? undefined
              : next === 'none'
                ? null
                : next.slice(4),
          )
        }
      />
    </Field>
  )
}
