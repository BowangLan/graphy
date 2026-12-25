import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { Separator } from '../../components/ui/separator'
import { Switch } from '../../components/ui/switch'
import type { NodeType } from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { computeSchemaTriples, type SchemaTriple } from '../../graph/queries'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { getEntityTypeLabel } from '../explore/explore-helpers'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph, useRun } from '../state/store'

/** Schema Metagraph tab displaying entity type distributions and clickable relation triples. */
export const SchemaTab = memo(function SchemaTab() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const run = useRun()

  const hiddenTypes = useExploreStore((state) => state.hiddenTypes)
  const toggleHiddenType = useExploreStore((state) => state.toggleHiddenType)
  const showAllTypes = useExploreStore((state) => state.showAllTypes)
  const setActiveMode = useExploreStore((state) => state.setActiveMode)

  const nodeIdsByType = useMemo(() => {
    const map = new Map<NodeType, string[]>()
    for (const node of document.nodes) {
      let list = map.get(node.type)
      if (!list) {
        list = []
        map.set(node.type, list)
      }
      list.push(node.id)
    }
    return map
  }, [document.nodes])

  const triples = useMemo(() => computeSchemaTriples(document), [document])

  const textNodeIds = nodeIdsByType.get('text') ?? []

  const handleSelectTriple = (triple: SchemaTriple) => {
    const typeById = new Map(document.nodes.map((node) => [node.id, node.type]))
    const matchedIds = new Set<string>()
    for (const edge of document.edges) {
      const fromType = typeById.get(edge.from.nodeId)
      const toType = typeById.get(edge.to.nodeId)
      const label = edge.label?.trim() ?? ''
      if (
        fromType === triple.fromType &&
        toType === triple.toType &&
        label === triple.label
      ) {
        matchedIds.add(edge.from.nodeId)
        matchedIds.add(edge.to.nodeId)
      }
    }
    const ids = [...matchedIds]
    if (ids.length === 0) return

    run(ops.selectNodes(ids))
    const fromLabel = getEntityTypeLabel(document, triple.fromType)
    const toLabel = getEntityTypeLabel(document, triple.toType)

    setActiveMode({
      kind: 'gravity',
      query: `${fromLabel} —${triple.label || 'LINK'}→ ${toLabel}`,
      hopDepth: 0,
      direction: 'both',
      pinnedIds: matchedIds,
      excludedIds: new Set(),
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-foreground">
            Entity Distribution
          </h3>
          {hiddenTypes.size > 0 && (
            <Button
              variant="ghost"
              size="small"
              onClick={showAllTypes}
              className="h-6 px-1.5 text-xs"
            >
              Show All
            </Button>
          )}
        </div>

        {entityTypes.length === 0 && textNodeIds.length === 0 ? (
          <p className="text-sm text-muted">No entities on the canvas yet.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border border border-border bg-background">
            {entityTypes.map((entity) => {
              const ids = nodeIdsByType.get(entity.type) ?? []
              const visible = !hiddenTypes.has(entity.type)

              return (
                <div
                  key={entity.type}
                  className="flex h-9 items-center justify-between gap-2 px-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex shrink-0 items-center"
                      style={{
                        color: visible ? getNodeColor(entity) : undefined,
                      }}
                    >
                      <Icon name={entity.icon} size={13} />
                    </span>
                    <span
                      className={
                        visible
                          ? 'truncate text-sm font-medium text-foreground'
                          : 'truncate text-sm text-muted line-through'
                      }
                    >
                      {entity.label}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      {ids.length}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={ids.length === 0}
                      onClick={() => run(ops.selectNodes(ids))}
                      className="h-6 px-1.5 text-xs"
                    >
                      Select All
                    </Button>
                    <Switch
                      aria-label={`Toggle ${entity.label} Visibility`}
                      label={<span className="sr-only">{entity.label}</span>}
                      checked={visible}
                      onCheckedChange={() => toggleHiddenType(entity.type)}
                    />
                  </div>
                </div>
              )
            })}

            {textNodeIds.length > 0 && (
              <div className="flex h-9 items-center justify-between gap-2 px-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon name="text" size={13} />
                  <span
                    className={
                      !hiddenTypes.has('text')
                        ? 'truncate text-sm font-medium text-foreground'
                        : 'truncate text-sm text-muted line-through'
                    }
                  >
                    Text
                  </span>
                  <span className="text-xs text-muted tabular-nums">
                    {textNodeIds.length}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="ghost"
                    size="small"
                    onClick={() => run(ops.selectNodes(textNodeIds))}
                    className="h-6 px-1.5 text-xs"
                  >
                    Select All
                  </Button>
                  <Switch
                    aria-label="Toggle Text Visibility"
                    label={<span className="sr-only">Text</span>}
                    checked={!hiddenTypes.has('text')}
                    onCheckedChange={() => toggleHiddenType('text')}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-foreground">
            Relation Triples
          </h3>
          <span className="text-xs text-muted tabular-nums">
            {triples.length}
          </span>
        </div>

        {triples.length === 0 ? (
          <p className="text-sm text-muted">
            No edges in this graph yet. Connect nodes to inspect schema triples.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border border border-border bg-background">
            {triples.map((triple) => {
              const fromConfig = getEntityTypeConfig(
                document.entityTypes,
                triple.fromType,
              )
              const toConfig = getEntityTypeConfig(
                document.entityTypes,
                triple.toType,
              )
              const fromLabel = getEntityTypeLabel(document, triple.fromType)
              const toLabel = getEntityTypeLabel(document, triple.toType)

              return (
                <button
                  key={`${triple.fromType}::${triple.label}::${triple.toType}`}
                  type="button"
                  onClick={() => handleSelectTriple(triple)}
                  title="Select matching nodes and spotlight in Gravity Lens"
                  className="flex min-h-9 items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-hover"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <span
                        className="flex items-center"
                        style={{
                          color: fromConfig
                            ? getNodeColor(fromConfig)
                            : undefined,
                        }}
                      >
                        <Icon name={fromConfig?.icon ?? 'text'} size={12} />
                      </span>
                      <span>{fromLabel}</span>
                    </span>
                    <span className="text-muted">—</span>
                    <span className="border border-border bg-surface px-1 py-0.5 font-medium text-muted">
                      {triple.label || 'LINK'}
                    </span>
                    <span className="text-muted">→</span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <span
                        className="flex items-center"
                        style={{
                          color: toConfig ? getNodeColor(toConfig) : undefined,
                        }}
                      >
                        <Icon name={toConfig?.icon ?? 'text'} size={12} />
                      </span>
                      <span>{toLabel}</span>
                    </span>
                  </div>
                  <span className="shrink-0 text-xs text-muted tabular-nums">
                    {triple.count}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
})
