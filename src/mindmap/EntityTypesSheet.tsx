import { useState } from 'react'
import { Button } from '../components/ui/button'
import { ChoiceGroup } from '../components/ui/choice-group'
import { cn } from '../components/ui/cn'
import { PlusIcon } from '../components/ui/icons'
import { Input } from '../components/ui/input'
import { Separator } from '../components/ui/separator'
import { Sheet, SheetContent } from '../components/ui/sheet'
import {
  createEntityNodeType,
  type ColorMode,
  type EntityNodeType,
  type EntityTypeConfig,
  type NodeColor,
} from '../graph/model'
import * as ops from '../graph/operations'
import { Icon } from '../icons/Icon'
import { ICON_LABELS, ICON_NAMES, type IconName } from '../icons/names'
import { getColorValue } from './appearance'
import { COLOR_OPTIONS } from './color-options'
import { useGraph, useRun } from './store'

const MODES: { value: ColorMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left border' },
  { value: 'all', label: 'All borders' },
]

const ICONS = ICON_NAMES.map((name) => ({
  value: name,
  label: ICON_LABELS[name],
  content: <Icon name={name} size={14} />,
}))

const EMPTY_ENTITY_TYPES: readonly EntityTypeConfig[] = []

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Configure the graph's dynamic entity types (label, icon, and color). */
export function EntityTypesSheet({ open, onOpenChange }: Props) {
  const entityTypes =
    useGraph((graph) => graph.document.entityTypes) ?? EMPTY_ENTITY_TYPES
  const nodes = useGraph((graph) => graph.document.nodes)
  const run = useRun()

  const [expandedType, setExpandedType] = useState<EntityNodeType | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [newColor, setNewColor] = useState<NodeColor>('blue')
  const [newIcon, setNewIcon] = useState<IconName>('tag')

  const countFor = (type: EntityNodeType) =>
    nodes.filter((node) => node.type === type).length

  const handleCreate = () => {
    const label = newLabel.trim()
    if (!label) return
    const base = createEntityNodeType(label)
    let type: EntityNodeType = base
    let suffix = 2
    while (entityTypes.some((entry) => entry.type === type)) {
      type = `${base}-${suffix++}`
    }
    const created = run(
      ops.addEntityType({
        type,
        label,
        icon: newIcon,
        color: newColor,
        colorMode: 'left',
      }),
    )
    if (created) {
      setNewLabel('')
      setExpandedType(type)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        title="Entity types"
        description="Configure the icon and color for each entity type in this graph. Changes update all matching nodes."
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            {entityTypes.length === 0 ? (
              <p className="text-base text-muted">
                No entity types yet. Add one below to turn this canvas into a
                typed graph.
              </p>
            ) : (
              entityTypes.map((entity) => {
                const isExpanded = expandedType === entity.type
                const count = countFor(entity.type)
                const accent =
                  entity.colorMode === 'none'
                    ? undefined
                    : getColorValue(entity.color)

                return (
                  <div
                    key={entity.type}
                    className="border border-border bg-background"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedType(isExpanded ? null : entity.type)
                      }
                      className={cn(
                        'flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-hover',
                        isExpanded && 'bg-hover',
                      )}
                    >
                      <span
                        className="flex size-4 shrink-0 items-center justify-center text-muted"
                        style={{ color: accent }}
                      >
                        <Icon name={entity.icon} size={14} />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                        {entity.label}
                      </span>
                      <span className="text-xs text-muted tabular-nums">
                        {count}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="flex flex-col gap-3 border-t border-border p-2.5">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor={`label-${entity.type}`}
                            className="text-sm font-medium text-muted"
                          >
                            Name
                          </label>
                          <Input
                            id={`label-${entity.type}`}
                            value={entity.label}
                            onChange={(event) =>
                              run(
                                ops.updateEntityType(entity.type, {
                                  label: event.target.value,
                                }),
                              )
                            }
                          />
                        </div>

                        <ChoiceGroup
                          label="Color mode"
                          options={MODES}
                          value={entity.colorMode}
                          onValueChange={(value) =>
                            run(
                              ops.updateEntityType(entity.type, {
                                colorMode: value,
                              }),
                            )
                          }
                          className="grid grid-cols-3"
                          optionClassName="border-border data-checked:border-foreground"
                        />

                        <ChoiceGroup
                          label="Color"
                          options={COLOR_OPTIONS}
                          value={
                            entity.colorMode === 'none' ? null : entity.color
                          }
                          onValueChange={(value) =>
                            run(
                              ops.updateEntityType(entity.type, {
                                color: value,
                                colorMode:
                                  entity.colorMode === 'none'
                                    ? 'left'
                                    : entity.colorMode,
                              }),
                            )
                          }
                          className="grid grid-cols-8"
                          optionClassName="h-auto aspect-square p-0.5"
                        />

                        <ChoiceGroup
                          label="Icon"
                          options={ICONS}
                          value={entity.icon}
                          onValueChange={(value) =>
                            run(
                              ops.updateEntityType(entity.type, {
                                icon: value,
                              }),
                            )
                          }
                          className="grid grid-cols-8"
                          optionClassName="h-auto aspect-square"
                        />

                        <div className="flex justify-end pt-1">
                          <Button
                            variant="danger"
                            size="small"
                            onClick={() => {
                              run(ops.removeEntityType(entity.type))
                              setExpandedType(null)
                            }}
                          >
                            Remove type
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <Separator />

          <div className="flex flex-col gap-3">
            <h3 className="text-base font-medium text-foreground">
              New entity type
            </h3>
            <div className="flex gap-1.5">
              <Input
                aria-label="New entity type name"
                placeholder="e.g. Repository, Metric, Cluster…"
                value={newLabel}
                onChange={(event) => setNewLabel(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    handleCreate()
                  }
                }}
              />
              <Button
                variant="primary"
                onClick={handleCreate}
                disabled={!newLabel.trim()}
              >
                <PlusIcon />
                Add
              </Button>
            </div>
            <ChoiceGroup
              label="Color"
              options={COLOR_OPTIONS}
              value={newColor}
              onValueChange={setNewColor}
              className="grid grid-cols-8"
              optionClassName="h-auto aspect-square p-0.5"
            />
            <ChoiceGroup
              label="Icon"
              options={ICONS}
              value={newIcon}
              onValueChange={setNewIcon}
              className="grid grid-cols-8"
              optionClassName="h-auto aspect-square"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
