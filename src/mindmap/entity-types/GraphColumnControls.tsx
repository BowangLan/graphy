import { ChoiceGroup } from '../../components/ui/choice-group'
import { Switch } from '../../components/ui/switch'
import type { EntityTypeConfig } from '../../graph/model'
import {
  getActiveView,
  resolveGraphColumn,
  updateGraphColumn,
  useExploreStore,
  type GraphColumn,
} from '../state/explore'
import { GroupingSelect } from './GroupingSelect'

export function GraphColumnControls({ entity }: { entity: EntityTypeConfig }) {
  const { type } = entity
  const { spec, grouping } = useExploreStore(getActiveView)
  const hidden = useExploreStore((state) => state.hiddenTypes.has(type))
  const toggle = useExploreStore((state) => state.toggleHiddenType)
  const update = useExploreStore((state) => state.updateActiveViewSpec)
  if (spec.kind !== 'graph') return null
  const column = spec.columns?.[type]
  const resolved = resolveGraphColumn(entity, column, grouping)
  const change = (patch: GraphColumn) =>
    update((prev) => updateGraphColumn(prev, type, patch))
  return (
    <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
      <Switch
        label="Show on Graph"
        checked={!hidden}
        onCheckedChange={() => toggle(type)}
      />
      <ChoiceGroup
        label="Item Style"
        className="grid grid-cols-4 gap-1"
        optionClassName="border-border"
        options={
          [
            { value: 'list', label: 'List' },
            { value: 'grid', label: 'Grid' },
            { value: 'table', label: 'Table' },
            { value: 'free', label: 'Free' },
          ] as const
        }
        value={resolved.view}
        onValueChange={(view) => change({ view })}
      />
      <GroupingSelect
        entity={entity}
        inherit
        inheritedGroupBy={resolved.inheritedGroupBy}
        value={column?.groupBy}
        onChange={(groupBy) => change({ groupBy })}
      />
    </div>
  )
}
