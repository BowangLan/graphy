import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { Input } from '../../components/ui/input'
import { Kbd } from '../../components/ui/kbd'
import { Select, type SelectOption } from '../../components/ui/select'
import { isEntityNodeType, type EntityNodeType } from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import {
  getNodeDisplayLabel,
  getEditablePropertyStats,
  predictNextPatterns,
} from '../../graph/queries'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { useExploreStore } from '../state/explore'
import {
  useEntityTypes,
  useGraph,
  useMindMapStore,
  useRun,
} from '../state/store'
import { getEntityTypeLabel, getSummonCandidates } from './explore-helpers'

export type SummonStripProps = {
  onCommitted?: (nodeId: string) => void
}

/** Floating bottom monochrome bar for Magnetic Summon Strip (connect existing or create ghost entity). */
export const SummonStrip = memo(function SummonStrip({
  onCommitted,
}: SummonStripProps) {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const store = useMindMapStore()
  const run = useRun()

  const summon = useExploreStore((state) => state.summon)
  const updateSummon = useExploreStore((state) => state.updateSummon)
  const closeSummon = useExploreStore((state) => state.closeSummon)

  const targetInputRef = useRef<HTMLInputElement>(null)
  const [ghostTypeOverride, setGhostTypeOverride] =
    useState<EntityNodeType | null>(null)

  const sourceNode = useMemo(
    () =>
      summon
        ? document.nodes.find((node) => node.id === summon.sourceId)
        : undefined,
    [document.nodes, summon],
  )

  const summonSourceId = summon?.sourceId ?? null
  useEffect(() => {
    if (summonSourceId) {
      requestAnimationFrame(() => targetInputRef.current?.focus())
    }
  }, [summonSourceId])

  const predictedPatterns = useMemo(() => {
    if (!summon || !sourceNode) return []
    return predictNextPatterns(document, sourceNode.type, summon.direction)
  }, [document, summon, sourceNode])

  const verbSuggestions = useMemo(() => {
    const seen = new Set<string>()
    const verbs: string[] = []
    for (const pattern of predictedPatterns) {
      if (pattern.verb && !seen.has(pattern.verb)) {
        seen.add(pattern.verb)
        verbs.push(pattern.verb)
      }
    }
    return verbs.slice(0, 5)
  }, [predictedPatterns])

  const candidates = useMemo(
    () => (summon ? getSummonCandidates(document, summon) : []),
    [document, summon],
  )

  const defaultGhostType: EntityNodeType | null = useMemo(() => {
    if (!summon || !sourceNode) return entityTypes[0]?.type ?? null
    const matchingPattern = predictedPatterns.find(
      (pattern) =>
        isEntityNodeType(pattern.targetType) &&
        (!summon.verb.trim() ||
          pattern.verb.toLowerCase() === summon.verb.trim().toLowerCase()),
    )
    if (matchingPattern && isEntityNodeType(matchingPattern.targetType)) {
      return matchingPattern.targetType
    }
    if (isEntityNodeType(sourceNode.type)) return sourceNode.type
    return entityTypes[0]?.type ?? null
  }, [summon, sourceNode, predictedPatterns, entityTypes])

  const ghostType: EntityNodeType | null =
    ghostTypeOverride && entityTypes.some((e) => e.type === ghostTypeOverride)
      ? ghostTypeOverride
      : defaultGhostType

  const ghostTypeOptions = useMemo<SelectOption<EntityNodeType>[]>(
    () =>
      entityTypes.map((entity) => ({
        value: entity.type,
        label: entity.label,
      })),
    [entityTypes],
  )

  if (!summon || !sourceNode) return null

  const clampedIndex =
    candidates.length === 0
      ? 0
      : Math.min(summon.selectedIndex, candidates.length - 1)

  const commitCandidate = (targetId: string) => {
    const fromId = summon.direction === 'out' ? summon.sourceId : targetId
    const toId = summon.direction === 'out' ? targetId : summon.sourceId
    const ok = run(ops.connectNodes(fromId, toId, summon.verb.trim()))
    if (ok) {
      run(ops.selectNodes([targetId]))
      onCommitted?.(targetId)
      closeSummon()
    }
  }

  const commitGhostCreate = () => {
    const trimmed = summon.query.trim()
    if (!trimmed || !ghostType) return
    const stats = getEditablePropertyStats(document, ghostType)
    const defaultKeys = stats
      .filter((s) => s.coverage >= 0.35)
      .slice(0, 3)
      .map((s) => ({ key: s.key, value: '' }))

    const ok = run(
      ops.createEntityAndConnect(summon.sourceId, summon.direction, {
        type: ghostType,
        label: trimmed,
        properties: defaultKeys,
        edgeLabel: summon.verb.trim() || undefined,
      }),
    )
    if (ok) {
      const nextSel = store.getState().graph.selection
      const createdId =
        nextSel?.kind === 'nodes' ? nextSel.ids[0] : summon.sourceId
      onCommitted?.(createdId ?? summon.sourceId)
      closeSummon()
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeSummon()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (candidates.length > 0) {
        updateSummon({
          selectedIndex: (clampedIndex + 1) % candidates.length,
        })
      }
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (candidates.length > 0) {
        updateSummon({
          selectedIndex:
            (clampedIndex - 1 + candidates.length) % candidates.length,
        })
      }
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const chosen = candidates[clampedIndex]
      if (chosen) {
        commitCandidate(chosen.id)
      } else if (summon.query.trim()) {
        commitGhostCreate()
      }
    }
  }

  const showGhostCreate =
    candidates.length === 0 && summon.query.trim().length > 0 && ghostType

  return (
    <div
      role="region"
      aria-label="Magnetic Summon Connect"
      className="fixed bottom-16 left-1/2 z-20 flex w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 flex-col border border-border bg-surface"
    >
      {candidates.length > 0 && (
        <div className="flex max-h-40 flex-col divide-y divide-border overflow-y-auto border-b border-border bg-background">
          {candidates.map((node, index) => {
            const isSelected = index === clampedIndex
            const config = getEntityTypeConfig(document.entityTypes, node.type)
            const color = config ? getNodeColor(config) : undefined

            return (
              <button
                key={node.id}
                type="button"
                onMouseEnter={() => updateSummon({ selectedIndex: index })}
                onClick={() => commitCandidate(node.id)}
                className={cn(
                  'flex h-7 items-center justify-between gap-2 px-2.5 text-left text-xs transition-colors',
                  isSelected
                    ? 'bg-hover text-foreground'
                    : 'text-muted hover:bg-hover hover:text-foreground',
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="flex items-center" style={{ color }}>
                    <Icon name={config?.icon ?? 'text'} size={12} />
                  </span>
                  <span className="truncate font-medium">
                    {getNodeDisplayLabel(node) || 'Untitled'}
                  </span>
                </span>
                <span className="shrink-0 text-muted">
                  {getEntityTypeLabel(document, node.type)}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {showGhostCreate && (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-2.5 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-foreground">
              Create &ldquo;{summon.query.trim()}&rdquo;
            </span>
            <Select
              aria-label="New Entity Type"
              options={ghostTypeOptions}
              value={ghostType}
              onValueChange={setGhostTypeOverride}
              className="h-6 w-32 px-1.5 text-xs"
            />
          </div>
          <Button
            type="button"
            variant="primary"
            size="small"
            onClick={commitGhostCreate}
            className="h-6 px-2 text-xs"
          >
            Create &amp; Connect
          </Button>
        </div>
      )}

      <div className="flex items-center gap-1.5 p-1.5">
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={() =>
            updateSummon({
              direction: summon.direction === 'out' ? 'in' : 'out',
            })
          }
          className="h-7 shrink-0 px-2 text-xs"
        >
          {summon.direction === 'out' ? '→ Outgoing' : '← Incoming'}
        </Button>

        <Input
          aria-label="Relationship Verb"
          value={summon.verb}
          onChange={(event) => updateSummon({ verb: event.target.value })}
          onKeyDown={handleKeyDown}
          placeholder="Verb (e.g. DEPENDS_ON)"
          className="h-7 w-40 shrink-0 px-2 text-xs"
        />

        <Input
          ref={targetInputRef}
          aria-label="Search Or Create Target Entity"
          value={summon.query}
          onChange={(event) =>
            updateSummon({ query: event.target.value, selectedIndex: 0 })
          }
          onKeyDown={handleKeyDown}
          placeholder={`Summon target from ${getNodeDisplayLabel(sourceNode) || 'node'}…`}
          className="h-7 flex-1 px-2 text-xs"
        />

        <Button
          type="button"
          variant="ghost"
          size="small"
          onClick={closeSummon}
          className="h-7 shrink-0 px-2 text-xs"
        >
          Cancel
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-2 py-1 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-1">
          {verbSuggestions.length > 0 && (
            <>
              <span>Suggested:</span>
              {verbSuggestions.map((verb) => (
                <button
                  key={verb}
                  type="button"
                  onClick={() => updateSummon({ verb })}
                  className={cn(
                    'h-5 border px-1.5 text-xs transition-colors',
                    summon.verb === verb
                      ? 'border-foreground bg-hover text-foreground'
                      : 'border-border bg-background text-muted hover:border-border-strong hover:text-foreground',
                  )}
                >
                  {verb}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1">
            <Kbd>↑↓</Kbd> Cycle
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> Connect
          </span>
          <span className="flex items-center gap-1">
            <Kbd>Esc</Kbd> Close
          </span>
        </div>
      </div>
    </div>
  )
})
