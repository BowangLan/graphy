import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import {
  CheckIcon,
  ChevronDownIcon,
  PlusIcon,
} from '../../components/ui/icons'
import { Input } from '../../components/ui/input'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/ui/menu'
import { Select, type SelectOption } from '../../components/ui/select'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { AxisConfigPopover } from '../explore/AxisConfigPopover'
import { PivotConfigPopover } from '../explore/PivotConfigPopover'
import { useReturnFocus } from '../hooks/use-return-focus'
import {
  createDefaultSheetConfig,
  GRAPH_VIEW_ID,
  useExploreStore,
  type SavedView,
  type ViewKind,
} from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

export type ViewsBarProps = {
  onSelectView: (viewId: string) => void
}

function getViewKindBadge(kind: ViewKind): string {
  switch (kind) {
    case 'graph':
      return 'Graph'
    case 'sheet':
      return 'Table'
    case 'board':
      return 'Board'
    case 'timeline':
      return 'Timeline'
    case 'matrix':
      return 'Matrix'
  }
}

/**
 * Adaptive progressive-disclosure Views control.
 * Renders a quiet `Graph ▾` menu in Calm Mode, and expands into a compact
 * segmented view strip once multiple views are pinned or a non-Graph view is active.
 */
export const ViewsBar = memo(function ViewsBar({
  onSelectView,
}: ViewsBarProps) {
  const views = useExploreStore((state) => state.views)
  const activeViewId = useExploreStore((state) => state.activeViewId)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const renameView = useExploreStore((state) => state.renameView)
  const duplicateView = useExploreStore((state) => state.duplicateView)
  const setViewPinned = useExploreStore((state) => state.setViewPinned)
  const deleteView = useExploreStore((state) => state.deleteView)
  const createView = useExploreStore((state) => state.createView)

  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()

  const [calmMenuOpen, setCalmMenuOpen] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [lifecycleMenuOpen, setLifecycleMenuOpen] = useState(false)

  const [axisDialog, setAxisDialog] = useState<'board' | 'timeline' | null>(
    null,
  )
  const [pivotOpen, setPivotOpen] = useState(false)

  const [tableDialogOpen, setTableDialogOpen] = useState(false)
  const [tableEntityType, setTableEntityType] = useState<EntityNodeType | null>(
    null,
  )
  const [tableName, setTableName] = useState('')

  const [renameTarget, setRenameTarget] = useState<{
    id: string
    name: string
  } | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const calmFinalFocus = useReturnFocus(calmMenuOpen)
  const addFinalFocus = useReturnFocus(addMenuOpen)
  const lifecycleFinalFocus = useReturnFocus(lifecycleMenuOpen)
  const tableFinalFocus = useReturnFocus(tableDialogOpen)
  const renameFinalFocus = useReturnFocus(renameTarget !== null)

  const pinnedViews = useMemo(
    () => views.filter((view) => view.pinned),
    [views],
  )
  const unpinnedViews = useMemo(
    () => views.filter((view) => !view.pinned),
    [views],
  )
  const activeView = useMemo(
    () => views.find((view) => view.id === activeViewId) ?? views[0],
    [views, activeViewId],
  )

  const visibleTabs = useMemo<SavedView[]>(() => {
    const graphView = views.find((view) => view.id === GRAPH_VIEW_ID)
    const otherPinned = pinnedViews.filter((view) => view.id !== GRAPH_VIEW_ID)
    const tabs: SavedView[] = graphView
      ? [graphView, ...otherPinned]
      : [...otherPinned]
    if (
      activeView &&
      !activeView.pinned &&
      !tabs.some((view) => view.id === activeView.id)
    ) {
      tabs.push(activeView)
    }
    return tabs
  }, [views, pinnedViews, activeView])

  const typeOptions = useMemo<SelectOption<EntityNodeType>[]>(() => {
    const counts = new Map<EntityNodeType, number>()
    for (const node of document.nodes) {
      if (isEntityNode(node)) {
        counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
      }
    }
    return entityTypes.map((entity) => ({
      value: entity.type,
      label: `${entity.label} (${counts.get(entity.type) ?? 0})`,
    }))
  }, [document.nodes, entityTypes])

  const hasEntityTypes = entityTypes.length > 0
  const effectiveTableType: EntityNodeType | null =
    tableEntityType && entityTypes.some((e) => e.type === tableEntityType)
      ? tableEntityType
      : (entityTypes[0]?.type ?? null)

  const effectiveTableLabel = useMemo(
    () =>
      entityTypes.find((entry) => entry.type === effectiveTableType)?.label ??
      null,
    [entityTypes, effectiveTableType],
  )

  const isCalmMode =
    pinnedViews.length === 1 && activeView?.id === GRAPH_VIEW_ID

  const openTableDialog = () => {
    setTableEntityType(entityTypes[0]?.type ?? null)
    setTableName('')
    setTableDialogOpen(true)
  }

  const handleCreateTableView = () => {
    if (!effectiveTableType) return
    const resolvedName =
      tableName.trim() ||
      (effectiveTableLabel ? `${effectiveTableLabel} Table` : '')
    const createdId = createView({
      name: resolvedName,
      spec: {
        kind: 'sheet',
        config: createDefaultSheetConfig(effectiveTableType, {
          groupBy: entityTypes.find((entry) => entry.type === effectiveTableType)?.defaultGroupBy ?? null,
        }),
      },
      pinned: true,
    })
    onSelectView(createdId)
    setTableDialogOpen(false)
  }

  const openRenameDialog = (view: SavedView) => {
    setRenameTarget({ id: view.id, name: view.name })
    setRenameDraft(view.name)
  }

  const handleConfirmRename = () => {
    if (!renameTarget) return
    const trimmed = renameDraft.trim()
    if (!trimmed) return
    renameView(renameTarget.id, trimmed)
    setRenameTarget(null)
  }

  const renderNewViewMenuItems = () => (
    <>
      <MenuItem disabled={!hasEntityTypes} onClick={openTableDialog}>
        New Table View…
      </MenuItem>
      <MenuItem
        disabled={!hasEntityTypes}
        onClick={() => setAxisDialog('board')}
      >
        New Board View…
      </MenuItem>
      <MenuItem
        disabled={!hasEntityTypes}
        onClick={() => setAxisDialog('timeline')}
      >
        New Timeline View…
      </MenuItem>
      <MenuItem disabled={!hasEntityTypes} onClick={() => setPivotOpen(true)}>
        New Matrix View…
      </MenuItem>
      {!hasEntityTypes && (
        <div className="px-2.5 py-1.5 text-xs text-muted">
          Add an entity type to create structured views.
        </div>
      )}
    </>
  )

  const renderUnpinnedMenuItems = () =>
    unpinnedViews.map((view) => {
      const isSelected = activeView?.id === view.id
      return (
        <MenuItem key={view.id} onClick={() => onSelectView(view.id)}>
          <span className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5">
              {isSelected ? (
                <CheckIcon
                  width={12}
                  height={12}
                  className="shrink-0 text-foreground"
                />
              ) : null}
              <span className="truncate">{view.name}</span>
            </span>
            <span className="shrink-0 text-xs text-muted">
              {getViewKindBadge(view.spec.kind)}
            </span>
          </span>
        </MenuItem>
      )
    })

  return (
    <>
      {isCalmMode ? (
        <Menu open={calmMenuOpen} onOpenChange={setCalmMenuOpen}>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                onMouseDown={(event) => event.preventDefault()}
                className="h-8 border-border bg-surface px-2.5 text-sm"
              />
            }
          >
            <span>Graph</span>
            <ChevronDownIcon width={12} height={12} className="text-muted" />
          </MenuTrigger>
          <MenuContent finalFocus={calmFinalFocus} className="min-w-52">
            {unpinnedViews.length > 0 && (
              <>
                {renderUnpinnedMenuItems()}
                <MenuSeparator />
              </>
            )}
            {renderNewViewMenuItems()}
          </MenuContent>
        </Menu>
      ) : (
        <div className="flex h-8 items-center divide-x divide-border border border-border bg-surface">
          {visibleTabs.map((view) => {
            const isActive = activeView?.id === view.id
            const isGraph = view.id === GRAPH_VIEW_ID
            const isUnpinned = !view.pinned

            if (isActive && !isGraph) {
              return (
                <Menu
                  key={view.id}
                  open={lifecycleMenuOpen}
                  onOpenChange={setLifecycleMenuOpen}
                >
                  <MenuTrigger
                    render={
                      <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        title={
                          isUnpinned
                            ? 'Unpinned view — click to pin or manage'
                            : 'Manage view'
                        }
                        className={cn(
                          'flex h-full items-center gap-1.5 px-2.5 text-sm font-medium whitespace-nowrap transition-colors select-none hover:bg-hover hover:text-foreground data-popup-open:bg-hover data-popup-open:text-foreground',
                          activeInspection === null
                            ? 'bg-hover text-foreground'
                            : 'bg-hover/60 text-muted',
                        )}
                      />
                    }
                  >
                    {isUnpinned && (
                      <span className="flex shrink-0 items-center text-muted">
                        <Icon name="pin" size={11} />
                      </span>
                    )}
                    <span className={cn(isUnpinned && 'italic')}>
                      {view.name}
                    </span>
                    <ChevronDownIcon
                      width={12}
                      height={12}
                      className="text-muted"
                    />
                  </MenuTrigger>
                  <MenuContent
                    finalFocus={lifecycleFinalFocus}
                    className="min-w-48"
                  >
                    <MenuItem onClick={() => openRenameDialog(view)}>
                      Rename View…
                    </MenuItem>
                    <MenuItem
                      onClick={() => {
                        const copyId = duplicateView(view.id)
                        if (copyId) onSelectView(copyId)
                      }}
                    >
                      Duplicate View
                    </MenuItem>
                    <MenuItem
                      onClick={() => setViewPinned(view.id, !view.pinned)}
                    >
                      {view.pinned ? 'Unpin from Bar' : 'Pin to Bar'}
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem
                      variant="danger"
                      onClick={() => deleteView(view.id)}
                    >
                      Delete View
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )
            }

            return (
              <button
                key={view.id}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onSelectView(view.id)}
                className={cn(
                  'flex h-full items-center gap-1.5 px-2.5 text-sm font-medium whitespace-nowrap transition-colors select-none hover:bg-hover hover:text-foreground',
                  isActive
                    ? activeInspection === null
                      ? 'bg-hover text-foreground'
                      : 'bg-hover/60 text-muted'
                    : 'text-muted',
                )}
              >
                {isUnpinned && (
                  <span className="flex shrink-0 items-center text-muted">
                    <Icon name="pin" size={11} />
                  </span>
                )}
                <span className={cn(isUnpinned && 'italic')}>{view.name}</span>
              </button>
            )
          })}

          <Menu open={addMenuOpen} onOpenChange={setAddMenuOpen}>
            <MenuTrigger
              render={
                <button
                  type="button"
                  aria-label="New View"
                  onMouseDown={(event) => event.preventDefault()}
                  className="flex h-full items-center justify-center px-2 text-muted transition-colors select-none hover:bg-hover hover:text-foreground data-popup-open:bg-hover data-popup-open:text-foreground"
                />
              }
            >
              <PlusIcon width={13} height={13} />
            </MenuTrigger>
            <MenuContent finalFocus={addFinalFocus} className="min-w-52">
              {renderNewViewMenuItems()}
              {unpinnedViews.length > 0 && (
                <>
                  <MenuSeparator />
                  {renderUnpinnedMenuItems()}
                </>
              )}
            </MenuContent>
          </Menu>
        </div>
      )}

      <AxisConfigPopover
        open={axisDialog !== null}
        onOpenChange={(open) => {
          if (!open) setAxisDialog(null)
        }}
        initialTimeline={axisDialog === 'timeline'}
      />

      <PivotConfigPopover open={pivotOpen} onOpenChange={setPivotOpen} />

      <Dialog open={tableDialogOpen} onOpenChange={setTableDialogOpen}>
        <DialogContent
          dimmed={false}
          finalFocus={tableFinalFocus}
          title="New Table View"
          description="Create a saved table view for an entity type."
          className="max-w-sm"
          footer={
            <>
              <Button
                variant="ghost"
                onClick={() => setTableDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!effectiveTableType}
                onClick={handleCreateTableView}
              >
                Create Table View
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <Field label="Entity Type">
              <Select
                options={typeOptions}
                value={effectiveTableType}
                onValueChange={setTableEntityType}
                placeholder="Choose Entity Type…"
              />
            </Field>
            <Field
              label="View Name"
              description="Leave blank to use the default entity table name."
            >
              <Input
                value={tableName}
                onChange={(event) => setTableName(event.target.value)}
                placeholder={
                  effectiveTableLabel
                    ? `${effectiveTableLabel} Table`
                    : 'Table View'
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && effectiveTableType) {
                    event.preventDefault()
                    handleCreateTableView()
                  }
                }}
              />
            </Field>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
      >
        <DialogContent
          dimmed={false}
          finalFocus={renameFinalFocus}
          title="Rename View"
          className="max-w-sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!renameDraft.trim()}
                onClick={handleConfirmRename}
              >
                Save
              </Button>
            </>
          }
        >
          <Field label="View Name">
            <Input
              value={renameDraft}
              onChange={(event) => setRenameDraft(event.target.value)}
              placeholder="View Name"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === 'Enter' && renameDraft.trim()) {
                  event.preventDefault()
                  handleConfirmRename()
                }
              }}
            />
          </Field>
        </DialogContent>
      </Dialog>
    </>
  )
})
