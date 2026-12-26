import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { cn } from '../../components/ui/cn'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import { CloseIcon, PlusIcon, SearchIcon } from '../../components/ui/icons'
import { Input } from '../../components/ui/input'
import { Kbd } from '../../components/ui/kbd'
import { Select, type SelectOption } from '../../components/ui/select'
import {
  type EntityNode,
  type EntityNodeType,
  type EntityProperty,
  type MindMapNode,
  type NodeType,
} from '../../graph/model'
import { findAttribute, getAttributes, valueError } from '../../graph/attributes'
import { AttributeInput } from '../entity-types/AttributeInput'
import { createNode, getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import {
  computeDegrees,
  evaluateQuery,
  getNodeDisplayLabel,
  getEditablePropertyStats,
  getTypePropertyStats,
  predictNextPatterns,
} from '../../graph/queries'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore } from '../state/explore'
import {
  useEntityTypes,
  useGraph,
  useMindMapStore,
  useRun,
} from '../state/store'
import {
  formatQueryToken,
  getEntityTypeLabel,
  getMatchedPropertyHint,
  removeQueryTokenAt,
} from './explore-helpers'

const CONNECT_DIR_OPTIONS: readonly { value: 'out' | 'in'; label: string }[] = [
  { value: 'out', label: 'Outgoing →' },
  { value: 'in', label: '← Incoming' },
]

export type CommandQueryDialogProps = {
  onRevealNode: (id: string) => void
}

/** Command & Query Dialog (Cmd+K) with structured Search + Gravity Lens and Quick Capture. */
export const CommandQueryDialog = memo(function CommandQueryDialog({
  onRevealNode,
}: CommandQueryDialogProps) {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const store = useMindMapStore()
  const run = useRun()

  const commandOpen = useExploreStore((state) => state.commandOpen)
  const commandTab = useExploreStore((state) => state.commandTab)
  const openCommand = useExploreStore((state) => state.openCommand)
  const closeCommand = useExploreStore((state) => state.closeCommand)
  const setActiveMode = useExploreStore((state) => state.setActiveMode)

  const finalFocus = useReturnFocus(commandOpen)

  // Search tab state
  const [query, setQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map())

  // Quick Capture tab state
  const [captureType, setCaptureType] = useState<EntityNodeType | null>(null)
  const [captureName, setCaptureName] = useState('')
  const [propValues, setPropValues] = useState<Record<string, string>>({})
  const [connectTargetId, setConnectTargetId] = useState<string>('__none__')
  const [connectDir, setConnectDir] = useState<'out' | 'in'>('out')
  const [connectVerb, setConnectVerb] = useState('')

  const effectiveCaptureType: EntityNodeType | null =
    captureType && entityTypes.some((e) => e.type === captureType)
      ? captureType
      : (entityTypes[0]?.type ?? null)

  // Focus search input when opening Search tab
  useEffect(() => {
    if (commandOpen && commandTab === 'search') {
      requestAnimationFrame(() => searchInputRef.current?.focus())
    }
  }, [commandOpen, commandTab])

  const degrees = useMemo(
    () => (commandOpen ? computeDegrees(document) : new Map()),
    [commandOpen, document],
  )

  const evaluation = useMemo(
    () =>
      commandOpen
        ? evaluateQuery(document, query)
        : { matchedIds: new Set<string>(), tokens: [] },
    [commandOpen, document, query],
  )

  const matchingNodes = useMemo(() => {
    if (!commandOpen) return []
    const trimmed = query.trim()
    const base = trimmed
      ? document.nodes.filter((node) => evaluation.matchedIds.has(node.id))
      : [...document.nodes]

    return base
      .sort((a, b) => {
        const da = degrees.get(a.id)?.total ?? 0
        const db = degrees.get(b.id)?.total ?? 0
        if (db !== da) return db - da
        return getNodeDisplayLabel(a).localeCompare(getNodeDisplayLabel(b))
      })
      .slice(0, 80)
  }, [commandOpen, document.nodes, query, evaluation.matchedIds, degrees])

  const groupedResults = useMemo(() => {
    const byType = new Map<NodeType, MindMapNode[]>()
    for (const node of matchingNodes) {
      let list = byType.get(node.type)
      if (!list) {
        list = []
        byType.set(node.type, list)
      }
      list.push(node)
    }

    const groups: Array<{
      type: NodeType
      label: string
      nodes: Array<{ node: MindMapNode; flatIndex: number }>
    }> = []
    let cursor = 0
    for (const [type, nodes] of byType) {
      groups.push({
        type,
        label: getEntityTypeLabel(document, type),
        nodes: nodes.map((node) => ({ node, flatIndex: cursor++ })),
      })
    }
    return groups
  }, [matchingNodes, document])

  const flatNodes = useMemo(
    () => groupedResults.flatMap((group) => group.nodes.map((item) => item.node)),
    [groupedResults],
  )

  const clampedIndex =
    flatNodes.length === 0
      ? 0
      : Math.min(highlightedIndex, flatNodes.length - 1)

  useEffect(() => {
    itemRefs.current.get(clampedIndex)?.scrollIntoView({ block: 'nearest' })
  }, [clampedIndex])

  const quickExamples = useMemo(() => {
    if (!commandOpen) return []
    const examples: string[] = []
    const firstEntity = entityTypes[0]
    if (firstEntity) {
      examples.push(`type:${firstEntity.label}`)
      const topStat = getTypePropertyStats(document, firstEntity.type)[0]
      if (topStat?.sampleValues[0]) {
        const sample = topStat.sampleValues[0]
        examples.push(
          `${topStat.key}=${sample.includes(' ') ? `"${sample}"` : sample}`,
        )
      }
    }
    const firstVerb = document.edges.find((e) => e.label?.trim())?.label?.trim()
    if (firstVerb) examples.push(`rel:${firstVerb}`)
    examples.push('in=0')
    return examples
  }, [commandOpen, document, entityTypes])

  const selectAndReveal = (nodeId: string) => {
    run(ops.selectNodes([nodeId]))
    onRevealNode(nodeId)
    closeCommand()
  }

  const launchGravityLens = () => {
    const trimmed = query.trim()
    if (!trimmed) return
    setActiveMode({
      kind: 'gravity',
      query: trimmed,
      hopDepth: 0,
      direction: 'both',
      pinnedIds: new Set(),
      excludedIds: new Set(),
    })
    closeCommand()
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (flatNodes.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % flatNodes.length)
      }
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (flatNodes.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + flatNodes.length) % flatNodes.length,
        )
      }
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if ((event.metaKey || event.ctrlKey) && query.trim()) {
        launchGravityLens()
        return
      }
      if (event.shiftKey && flatNodes.length > 0) {
        run(ops.selectNodes(flatNodes.map((n) => n.id)))
        closeCommand()
        return
      }
      const chosen = flatNodes[clampedIndex]
      if (chosen) {
        selectAndReveal(chosen.id)
      }
    }
  }

  // Quick Capture schema stats & target options
  const captureTypeOptions = useMemo<SelectOption<EntityNodeType>[]>(
    () =>
      entityTypes.map((entity) => ({
        value: entity.type,
        label: entity.label,
      })),
    [entityTypes],
  )

  const captureKeys = () => {
    if (!effectiveCaptureType) return []
    const declared = getAttributes(getEntityTypeConfig(document.entityTypes, effectiveCaptureType)).filter(field => field.kind !== 'relationship')
    if (declared.length) return declared.map(field => field.key)
    const stats = getEditablePropertyStats(document, effectiveCaptureType)
    const high = stats.filter((s) => s.coverage >= 0.35).map((s) => s.key)
    return (high.length > 0 ? high : stats.map((s) => s.key)).slice(0, 4)
  }
  const seededKeys = captureKeys()
  const captureValue = (key: string) => Object.hasOwn(propValues, key) ? propValues[key] : ''

  const targetNodeOptions = useMemo<SelectOption<string>[]>(
    () => [
      { value: '__none__', label: 'None (Standalone)' },
      ...document.nodes.map((node) => ({
        value: node.id,
        label: `${getNodeDisplayLabel(node) || 'Untitled'} (${getEntityTypeLabel(document, node.type)})`,
      })),
    ],
    [document],
  )

  const predictedCaptureVerbs = useMemo(() => {
    if (!effectiveCaptureType) return []
    const patterns = predictNextPatterns(
      document,
      effectiveCaptureType,
      connectDir,
    )
    const seen = new Set<string>()
    const verbs: string[] = []
    for (const pattern of patterns) {
      if (pattern.verb && !seen.has(pattern.verb)) {
        seen.add(pattern.verb)
        verbs.push(pattern.verb)
      }
    }
    return verbs.slice(0, 5)
  }, [document, effectiveCaptureType, connectDir])

  const invalidCapture = effectiveCaptureType && seededKeys.some(key =>
    valueError(findAttribute(document, effectiveCaptureType, key), captureValue(key)))
  const handleCaptureSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmedName = captureName.trim()
    if (!effectiveCaptureType || invalidCapture || !trimmedName) return

    const properties: EntityProperty[] = seededKeys
      .map((key) => ({ key, value: captureValue(key).trim() }))
      .filter((prop) => prop.value.length > 0)

    if (connectTargetId && connectTargetId !== '__none__') {
      // `createEntityAndConnect` treats `direction` from `sourceId` (the existing target):
      // if new -> target (`connectDir === 'out'`), that is incoming ('in') to target.
      const sourceDirection = connectDir === 'out' ? 'in' : 'out'
      const ok = run(
        ops.createEntityAndConnect(connectTargetId, sourceDirection, {
          type: effectiveCaptureType,
          label: trimmedName,
          properties,
          edgeLabel: connectVerb.trim() || undefined,
        }),
      )
      if (ok) {
        const nextSel = store.getState().graph.selection
        const createdId =
          nextSel?.kind === 'nodes' ? nextSel.ids[0] : connectTargetId
        if (createdId) onRevealNode(createdId)
      }
    } else {
      const avgX =
        document.nodes.length > 0
          ? document.nodes.reduce((sum, n) => sum + n.x, 0) /
            document.nodes.length
          : 0
      const avgY =
        document.nodes.length > 0
          ? document.nodes.reduce((sum, n) => sum + n.y, 0) /
            document.nodes.length
          : 0
      const id = crypto.randomUUID()
      const base = createNode(
        id,
        effectiveCaptureType,
        { x: Math.round(avgX + 40), y: Math.round(avgY + 40) },
        null,
        document.entityTypes,
      ) as EntityNode
      const node: EntityNode = {
        ...base,
        data: { label: trimmedName, properties },
      }
      if (run(ops.addNode(node))) {
        run(ops.selectNodes([node.id]))
        onRevealNode(node.id)
      }
    }

    setCaptureName('')
    setPropValues({})
    setConnectVerb('')
    setConnectTargetId('__none__')
    closeCommand()
  }

  return (
    <Dialog
      open={commandOpen}
      onOpenChange={(next) => {
        if (!next) closeCommand()
        else openCommand()
      }}
    >
      <DialogContent
        title="Command Palette"
        hideHeader
        finalFocus={finalFocus}
        className="h-[440px] max-w-xl"
        bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden p-0"
      >
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">
          {commandTab === 'search' ? (
            <>
              <SearchIcon className="shrink-0 text-muted" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search Or Query Graph"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setHighlightedIndex(0)
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder='Search or filter: stage=Negotiation, type:Deal, rel:WRITES, in=0'
                className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  aria-label="Clear Query"
                  onClick={() => {
                    setQuery('')
                    setHighlightedIndex(0)
                    searchInputRef.current?.focus()
                  }}
                  className="flex size-5 shrink-0 items-center justify-center text-muted transition-colors hover:bg-hover hover:text-foreground"
                >
                  <CloseIcon width={12} height={12} />
                </button>
              )}
            </>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-foreground">
              <PlusIcon className="shrink-0 text-muted" />
              <span>Quick Capture</span>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Command Mode"
            className="flex shrink-0 items-center border border-border bg-background"
          >
            <button
              type="button"
              role="tab"
              aria-selected={commandTab === 'search'}
              onClick={() => openCommand('search')}
              className={cn(
                'h-6 px-2 text-xs font-medium transition-colors',
                commandTab === 'search'
                  ? 'bg-hover text-foreground'
                  : 'text-muted hover:text-foreground',
              )}
            >
              Search
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={commandTab === 'capture'}
              onClick={() => openCommand('capture')}
              className={cn(
                'h-6 border-l border-border px-2 text-xs font-medium transition-colors',
                commandTab === 'capture'
                  ? 'bg-hover text-foreground'
                  : 'text-muted hover:text-foreground',
              )}
            >
              New
            </button>
          </div>
        </div>

        {commandTab === 'search' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-8 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border bg-background/60 px-3">
              {evaluation.tokens.length > 0 ? (
                <>
                  {evaluation.tokens.map((token, idx) => (
                    <span
                      key={`${token.kind}-${idx}`}
                      className="inline-flex h-5 shrink-0 items-center gap-1 border border-border bg-hover px-1.5 text-xs text-foreground"
                    >
                      <span>{formatQueryToken(token)}</span>
                      <button
                        type="button"
                        aria-label={`Remove Filter ${formatQueryToken(token)}`}
                        onClick={() =>
                          setQuery(removeQueryTokenAt(evaluation.tokens, idx))
                        }
                        className="text-muted transition-colors hover:text-foreground"
                      >
                        <CloseIcon width={10} height={10} />
                      </button>
                    </span>
                  ))}
                  <span className="ml-auto shrink-0 text-xs text-muted tabular-nums">
                    {evaluation.matchedIds.size} matched
                  </span>
                </>
              ) : (
                <>
                  <span className="shrink-0 text-xs text-muted">Try:</span>
                  {quickExamples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setQuery(example)}
                      className="h-5 shrink-0 border border-border bg-surface px-1.5 text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground"
                    >
                      {example}
                    </button>
                  ))}
                </>
              )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-background p-1.5">
              {groupedResults.length === 0 ? (
                <div className="flex flex-1 items-center justify-center">
                  <p className="text-sm text-muted">
                    No nodes match this query.
                  </p>
                </div>
              ) : (
                groupedResults.map((group) => {
                  const typeConfig = getEntityTypeConfig(
                    document.entityTypes,
                    group.type,
                  )
                  const typeColor = typeConfig
                    ? getNodeColor(typeConfig)
                    : undefined

                  return (
                    <div key={group.type} className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between px-2 py-1 text-xs text-muted">
                        <span className="flex items-center gap-1.5 font-medium">
                          <span
                            className="flex items-center"
                            style={{ color: typeColor }}
                          >
                            <Icon
                              name={typeConfig?.icon ?? 'text'}
                              size={12}
                            />
                          </span>
                          <span>{group.label}</span>
                        </span>
                        <span className="tabular-nums">
                          {group.nodes.length}
                        </span>
                      </div>

                      {group.nodes.map(({ node, flatIndex }) => {
                        const isHighlighted = flatIndex === clampedIndex
                        const hint = getMatchedPropertyHint(
                          node,
                          evaluation.tokens,
                        )
                        const deg = degrees.get(node.id) ?? {
                          in: 0,
                          out: 0,
                          total: 0,
                        }

                        return (
                          <button
                            key={node.id}
                            ref={(el) => {
                              if (el) itemRefs.current.set(flatIndex, el)
                              else itemRefs.current.delete(flatIndex)
                            }}
                            type="button"
                            onMouseEnter={() => setHighlightedIndex(flatIndex)}
                            onClick={() => selectAndReveal(node.id)}
                            className={cn(
                              'flex min-h-8 items-center justify-between gap-2 px-2 py-1 text-left transition-colors',
                              isHighlighted
                                ? 'bg-hover text-foreground'
                                : 'text-muted hover:bg-hover hover:text-foreground',
                            )}
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <span
                                className={cn(
                                  'truncate text-sm font-medium',
                                  isHighlighted && 'text-foreground',
                                )}
                              >
                                {getNodeDisplayLabel(node) || 'Untitled'}
                              </span>
                              {hint && (
                                <span className="truncate text-xs text-muted">
                                  {hint}
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 text-xs text-muted tabular-nums">
                              {deg.in}← {deg.out}→
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })
              )}
            </div>

            <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-border bg-surface px-3 text-xs text-muted">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-1">
                  <Kbd>↵</Kbd> Reveal
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>⇧↵</Kbd> Select All
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>⌘↵</Kbd> Gravity Lens
                </span>
              </div>
              <Button
                type="button"
                variant="primary"
                size="small"
                disabled={
                  query.trim().length === 0 || evaluation.matchedIds.size === 0
                }
                onClick={launchGravityLens}
                className={cn(
                  'h-6 px-2 text-xs',
                  query.trim().length === 0 && 'pointer-events-none opacity-0',
                )}
              >
                Gravity Lens
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleCaptureSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Entity Type">
                  <Select
                    options={captureTypeOptions}
                    value={effectiveCaptureType}
                    onValueChange={(next) => {
                      setCaptureType(next)
                      setPropValues({})
                    }}
                    placeholder="Choose Entity Type…"
                  />
                </Field>
                <Field label="Name">
                  <Input
                    value={captureName}
                    onChange={(event) => setCaptureName(event.target.value)}
                    placeholder="Entity name"
                    autoFocus={commandTab === 'capture'}
                  />
                </Field>
              </div>

              {seededKeys.length > 0 && (
                <div className="flex flex-col gap-2 border border-border bg-background p-2.5">
                  <span className="text-xs font-medium text-muted">
                    Schema Properties
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {seededKeys.map((key) => (
                      <AttributeInput key={key} label={key}
                        field={effectiveCaptureType ? findAttribute(document, effectiveCaptureType, key) : undefined}
                        value={captureValue(key)}
                        onChange={value => setPropValues(prev => ({ ...prev, [key]: value }))} />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 border border-border bg-background p-2.5">
                <span className="text-xs font-medium text-muted">
                  Optional Connection
                </span>
                <Field label="Connect To">
                  <Select
                    options={targetNodeOptions}
                    value={connectTargetId}
                    onValueChange={setConnectTargetId}
                  />
                </Field>

                {connectTargetId !== '__none__' && (
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <ChoiceGroup
                        label="Direction"
                        options={CONNECT_DIR_OPTIONS}
                        value={connectDir}
                        onValueChange={setConnectDir}
                        className="grid grid-cols-2 gap-1"
                        optionClassName="text-xs"
                      />
                      <Field label="Verb">
                        <Input
                          value={connectVerb}
                          onChange={(event) =>
                            setConnectVerb(event.target.value)
                          }
                          placeholder="e.g. OWNS, DEPENDS_ON"
                          className="h-7 px-2 text-xs"
                        />
                      </Field>
                    </div>
                    {predictedCaptureVerbs.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {predictedCaptureVerbs.map((verb) => (
                          <button
                            key={verb}
                            type="button"
                            onClick={() => setConnectVerb(verb)}
                            className="h-6 border border-border bg-surface px-1.5 text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground"
                          >
                            {verb}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex h-11 shrink-0 items-center justify-end gap-1.5 border-t border-border bg-surface px-3.5">
              <Button type="button" variant="ghost" onClick={closeCommand}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!effectiveCaptureType || !!invalidCapture || !captureName.trim()}
              >
                Create Entity
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
})
