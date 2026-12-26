import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import type { EntityTypeConfig } from '../../graph/model'
import * as ops from '../../graph/operations'
import { Icon } from '../../icons/Icon'
import { ICON_LABELS } from '../../icons/names'
import { getNodeColor } from '../appearance/colors'
import { AppearanceFields } from '../appearance/AppearanceFields'
import { getActiveView, useExploreStore } from '../state/explore'
import { useRun } from '../state/store'
import { CollapsedAttributes } from './CollapsedAttributes'
import { DerivedAttributePopover } from './DerivedAttributePopover'
import { EntitySettingPopover } from './EntitySettingPopover'
import { GraphColumnControls } from './GraphColumnControls'
import { graphColumnSummary } from './graph-column-summary'
import { GroupingSelect } from './GroupingSelect'

type Props = { entity: EntityTypeConfig; onRemoved: () => void }

export function EntityTypeEditor({ entity, onRemoved }: Props) {
  const run = useRun()
  const { type, collapsedAttributes = [] } = entity
  const spec = useExploreStore((state) => getActiveView(state).spec)
  const hidden = useExploreStore((state) => state.hiddenTypes.has(type))
  const color = getNodeColor(entity)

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

      <div className="divide-y divide-border border border-border">
        <EntitySettingPopover
          title="Appearance"
          summary={
            <span className="flex items-center gap-1.5">
              <span
                className="flex size-5 shrink-0 items-center justify-center border border-border-strong bg-background"
                style={{
                  color,
                  ...(entity.colorMode === 'left'
                    ? { borderLeftColor: color, borderLeftWidth: 3 }
                    : { borderColor: color }),
                }}
              >
                <Icon name={entity.icon} size={12} />
              </span>
              {ICON_LABELS[entity.icon]}
            </span>
          }
        >
          <AppearanceFields
            appearance={entity}
            onChange={(change) => run(ops.updateEntityType(type, change))}
          />
        </EntitySettingPopover>
        <EntitySettingPopover
          title="Derived Attributes"
          summary={entity.derivedAttributes?.length || 'None'}
        >
          <p className="text-sm text-muted">
            Use connected node names as read-only attributes. Choose Collapsed
            Attributes to show them on cards.
          </p>
          <div className="flex min-w-0 flex-col gap-1">
            {entity.derivedAttributes?.map((rule) => (
              <DerivedAttributePopover
                key={rule.key}
                entity={entity}
                rule={rule}
              />
            ))}
            <DerivedAttributePopover entity={entity} />
          </div>
        </EntitySettingPopover>
        <EntitySettingPopover
          title="Collapsed Attributes"
          wide
          summary={
            collapsedAttributes.length > 1
              ? `${collapsedAttributes.length} Selected`
              : (collapsedAttributes[0] ?? 'None')
          }
        >
          <CollapsedAttributes entity={entity} />
        </EntitySettingPopover>
        {spec.kind === 'graph' && (
          <EntitySettingPopover
            title="Graph View"
            summary={
              hidden
                ? 'Hidden'
                : graphColumnSummary(entity, spec.columns?.[type])
            }
          >
            <GraphColumnControls entity={entity} />
          </EntitySettingPopover>
        )}
      </div>

      <GroupingSelect
        entity={entity}
        value={entity.defaultGroupBy}
        onChange={(key) =>
          run(ops.updateEntityType(type, { defaultGroupBy: key ?? null }))
        }
      />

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
