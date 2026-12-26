import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
} from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import { getTypePropertyStats } from '../../graph/queries'
import { getDotPropertyOptions } from '../explore/explore-helpers'
import {
  createDefaultSheetConfig,
  type SavedView,
  type SheetExploreMode,
  type ViewConfig,
  type ViewKind,
} from '../state/explore'

type SheetConfig = Omit<SheetExploreMode, 'kind'>
export type MatrixViewConfig = Extract<ViewConfig, { kind: 'matrix' }>

/** Sorts a table by node name rather than by a property. */
export const NAME_SORT_KEY = '__label'

export const VIEW_KINDS: readonly { value: ViewKind; label: string }[] = [
  { value: 'graph', label: 'Graph' },
  { value: 'sheet', label: 'Table' },
  { value: 'board', label: 'Board' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'matrix', label: 'Matrix' },
]

export const VIEW_KIND_LABELS = Object.fromEntries(
  VIEW_KINDS.map(({ value, label }) => [value, label]),
) as Record<ViewKind, string>

/** Such as `Pipeline Board · Board View`. */
export function describeView({ name, pinned, spec }: SavedView): string {
  const title = `${name} · ${VIEW_KIND_LABELS[spec.kind]} View`
  return pinned ? title : `${title} · Unpinned`
}

function getEntityTypes(document: MindMapDocument): EntityNodeType[] {
  return [
    ...new Set([
      ...(document.entityTypes ?? []).map(({ type }) => type),
      ...document.nodes.filter(isEntityNode).map(({ type }) => type),
    ]),
  ]
}

/** The entity type a view is about, or the map's first if it has none. */
function getViewEntityType(
  spec: ViewConfig,
  document: MindMapDocument,
): EntityNodeType | null {
  const types = getEntityTypes(document)
  const candidates: (EntityNodeType | undefined)[] = []
  if (spec.kind === 'sheet') candidates.push(spec.config.entityType)
  else if (spec.kind === 'board' || spec.kind === 'timeline') {
    candidates.push(spec.entityType)
  } else if (spec.kind === 'matrix') {
    candidates.push(
      ...(spec.mode === 'card-grid'
        ? [spec.entityType, spec.rowType]
        : [spec.rowType, spec.entityType]),
    )
  }
  return candidates.find((type) => type && types.includes(type)) ?? types[0] ?? null
}

/** The property a table, board or timeline groups by, if `entityType` has it. */
function getGroupingProperty(
  spec: ViewConfig,
  document: MindMapDocument,
  entityType: EntityNodeType,
): string | null {
  const key =
    spec.kind === 'sheet'
      ? spec.config.groupBy
      : spec.kind === 'board' || spec.kind === 'timeline'
        ? spec.propertyKey
        : null
  return key &&
    getTypePropertyStats(document, entityType).some((stat) => stat.key === key)
    ? key
    : null
}

/** Dates or numbers for a timeline, categories for a board. Empty if none. */
export function pickDefaultAxisProperty(
  document: MindMapDocument,
  entityType: EntityNodeType,
  isTimeline: boolean,
): string {
  const stats = getTypePropertyStats(document, entityType)
  const preferred = isTimeline
    ? (stats.find((s) => /year|date|quarter|month|released/i.test(s.key)) ??
      stats.find((s) => s.isNumeric && s.distinctValues.length >= 2) ??
      stats.find((s) => s.isNumeric))
    : (stats.find((s) =>
        /^(stage|tier|status|segment|category|role|phase)$/i.test(s.key),
      ) ??
      stats.find(
        (s) =>
          !s.isCurrency &&
          s.distinctValues.length >= 2 &&
          s.distinctValues.length <= 10,
      ))
  return (preferred ?? stats[0])?.key ?? ''
}

/** A card grid for a type. It has no axes if there are no properties to use. */
export function createCardGrid(
  document: MindMapDocument,
  entityType: EntityNodeType,
  preferredColKey?: string | null,
): MatrixViewConfig {
  const keys = getDotPropertyOptions(document, entityType).map(
    ({ value }) => value,
  )
  const colKey =
    [
      preferredColKey,
      pickDefaultAxisProperty(document, entityType, false),
    ].find((key) => key && keys.includes(key)) ?? keys[0]
  const rowKey = keys.find((key) => key !== colKey) ?? colKey
  return {
    kind: 'matrix',
    mode: 'card-grid',
    entityType,
    ...(colKey && rowKey ? { colKey, rowKey } : {}),
  }
}

/** Compares a type with another, preferably one it has relationships with. */
function createRelationMatrix(
  document: MindMapDocument,
  rowType: EntityNodeType,
): MatrixViewConfig {
  const typeById = new Map(document.nodes.map(({ id, type }) => [id, type]))
  const linked = new Set<string | undefined>()
  for (const { from, to } of document.edges) {
    const fromType = typeById.get(from.nodeId)
    const toType = typeById.get(to.nodeId)
    if (fromType === rowType) linked.add(toType)
    if (toType === rowType) linked.add(fromType)
  }
  const others = getEntityTypes(document).filter((type) => type !== rowType)
  return {
    kind: 'matrix',
    mode: 'relation-matrix',
    rowType,
    colType: others.find((type) => linked.has(type)) ?? others[0] ?? rowType,
    maxHops: 1,
  }
}

/**
 * Turns a view into another kind, keeping its entity type and grouping where
 * the new kind has them. Unchanged if the map has no entity types to show.
 */
export function convertViewSpec(
  prev: ViewConfig,
  nextKind: ViewKind,
  document: MindMapDocument,
): ViewConfig {
  if (prev.kind === nextKind) return prev
  if (nextKind === 'graph') return { kind: 'graph' }

  const entityType = getViewEntityType(prev, document)
  if (!entityType) return prev
  const property = getGroupingProperty(prev, document, entityType)

  switch (nextKind) {
    case 'sheet':
      return {
        kind: 'sheet',
        config: createDefaultSheetConfig(entityType, {
          groupBy:
            property ??
            getEntityTypeConfig(document.entityTypes, entityType)
              ?.defaultGroupBy ??
            null,
        }),
      }
    case 'board':
    case 'timeline':
      return {
        kind: nextKind,
        entityType,
        propertyKey:
          property ??
          pickDefaultAxisProperty(document, entityType, nextKind === 'timeline'),
      }
    case 'matrix': {
      const grid = createCardGrid(document, entityType, property)
      return grid.colKey ? grid : createRelationMatrix(document, entityType)
    }
  }
}

/** Switches a matrix between its modes, keeping the type its rows are about. */
export function convertMatrixMode(
  prev: MatrixViewConfig,
  nextMode: MatrixViewConfig['mode'],
  document: MindMapDocument,
): MatrixViewConfig {
  if (prev.mode === nextMode) return prev
  const entityType = getViewEntityType(prev, document)
  if (!entityType) return prev
  return nextMode === 'card-grid'
    ? createCardGrid(document, entityType)
    : createRelationMatrix(document, entityType)
}

/** Shows another type in a table, dropping what only made sense for the last. */
export function changeSheetEntityType(
  prev: SheetConfig,
  entityType: EntityNodeType,
  document: MindMapDocument,
): SheetConfig {
  if (prev.entityType === entityType) return prev
  const { sortKey } = prev
  const canSort =
    sortKey === NAME_SORT_KEY ||
    getTypePropertyStats(document, entityType).some(({ key }) => key === sortKey)
  return createDefaultSheetConfig(entityType, {
    ...(canSort ? { sortKey, sortDir: prev.sortDir } : {}),
    groupBy:
      getEntityTypeConfig(document.entityTypes, entityType)?.defaultGroupBy ??
      null,
    alignNeighbors: prev.alignNeighbors,
    compactMatches: prev.compactMatches,
  })
}
