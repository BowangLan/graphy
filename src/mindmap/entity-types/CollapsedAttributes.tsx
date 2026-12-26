import { getAttributes } from '../../graph/attributes'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
import { ChevronDownIcon } from '../../components/ui/icons'
import { Select, type SelectOption } from '../../components/ui/select'
import {
  isEntityNode,
  type CollapsedAttributeView,
  type EntityTypeConfig,
} from '../../graph/model'
import { getCollapsedAttributeView } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { useGraph, useRun } from '../state/store'

const views: SelectOption<CollapsedAttributeView>[] = [
  { value: 'row', label: 'Row' },
  { value: 'badge', label: 'Badge' },
  { value: 'stat', label: 'Stat' },
  { value: 'text', label: 'Text' },
]

export function CollapsedAttributes({ entity }: { entity: EntityTypeConfig }) {
  const nodes = useGraph((graph) => graph.document.nodes)
  const run = useRun()
  const selected = entity.collapsedAttributes ?? []
  const keys = new Set(getAttributes(entity).map((rule) => rule.key))
  for (const node of nodes) {
    if (node.type !== entity.type || !isEntityNode(node)) continue
    for (const { key } of node.data.properties) {
      if (key.trim()) keys.add(key.trim())
    }
  }
  for (const key of selected) keys.delete(key)
  const available = Array.from(keys).sort((a, b) => a.localeCompare(b))
  const setSelected = (collapsedAttributes: string[]) =>
    run(ops.updateEntityType(entity.type, { collapsedAttributes }))
  const move = (from: number, to: number) => {
    const next = [...selected]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setSelected(next)
  }

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Collapsed Attributes</legend>
      {!available.length && !selected.length && (
        <p className="text-sm text-muted">
          Add properties to a node of this type to choose what appears here.
        </p>
      )}
      <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
        {[...selected, ...available].map((key, index) => {
          const checked = index < selected.length
          return (
            <div key={key} className="flex min-h-8 shrink-0 items-center gap-1">
              <Checkbox
                className="min-w-0 flex-1"
                label={
                  <span className="truncate text-sm" title={key}>
                    {key}
                  </span>
                }
                checked={checked}
                onCheckedChange={(show) =>
                  setSelected(
                    show
                      ? [...selected, key]
                      : selected.filter((item) => item !== key),
                  )
                }
              />
              {checked && (
                <>
                  <Select
                    aria-label={`View for ${key}`}
                    className="h-7 w-24 shrink-0 px-2 text-sm"
                    options={views}
                    value={getCollapsedAttributeView(entity, key)}
                    onValueChange={(view) =>
                      run(
                        ops.updateEntityType(entity.type, {
                          collapsedAttributeViews: {
                            ...entity.collapsedAttributeViews,
                            [key]: view,
                          },
                        }),
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Move ${key} Up`}
                    title="Move Up"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ChevronDownIcon className="rotate-180" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Move ${key} Down`}
                    title="Move Down"
                    disabled={index === selected.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ChevronDownIcon />
                  </Button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
