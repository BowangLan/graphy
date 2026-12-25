import { Checkbox } from '../../components/ui/checkbox'
import { isEntityNode, type EntityTypeConfig } from '../../graph/model'
import * as ops from '../../graph/operations'
import { useGraph, useRun } from '../state/store'

export function CollapsedAttributes({ entity }: { entity: EntityTypeConfig }) {
  const nodes = useGraph((graph) => graph.document.nodes)
  const run = useRun()
  const selected = entity.collapsedAttributes ?? []
  const keys = new Set<string>()
  for (const node of nodes) {
    if (node.type !== entity.type || !isEntityNode(node)) continue
    for (const { key } of node.data.properties) {
      if (key.trim()) keys.add(key.trim())
    }
  }
  // Keep a selected key removable even after its last value is deleted.
  for (const key of selected) keys.add(key)

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Collapsed Attributes</legend>
      {keys.size === 0 ? (
        <p className="text-sm text-muted">
          Add properties to a node of this type to choose what appears here.
        </p>
      ) : (
        <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
          {Array.from(keys)
            .sort((a, b) => a.localeCompare(b))
            .map((key) => (
              <Checkbox
                key={key}
                className="min-h-7 w-full min-w-0 shrink-0 px-1.5 hover:bg-hover"
                label={
                  <span className="truncate text-sm" title={key}>
                    {key}
                  </span>
                }
                checked={selected.includes(key)}
                onCheckedChange={(checked) =>
                  run(
                    ops.updateEntityType(entity.type, {
                      collapsedAttributes: checked
                        ? [...selected, key]
                        : selected.filter((item) => item !== key),
                    }),
                  )
                }
              />
            ))}
        </div>
      )}
    </fieldset>
  )
}
