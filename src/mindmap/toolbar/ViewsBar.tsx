import { entityOptions } from '../explore/explore-helpers'
import { memo, useMemo, useState } from 'react'
import { ToolbarButton } from './ToolbarButton'
import { cn } from '../../components/ui/cn'
import { Field } from '../../components/ui/field'
import { CheckIcon, ChevronDownIcon, PlusIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/ui/menu'
import { Select } from '../../components/ui/select'
import type { EntityNodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { AxisConfigPopover } from '../explore/AxisConfigPopover'
import { PivotConfigPopover } from '../explore/PivotConfigPopover'
import { useReturnFocus } from '../hooks/use-return-focus'
import {
  createDefaultSheetConfig,
  GRAPH_VIEW_ID,
  getActiveView,
  useExploreStore,
  type SavedView,
  type ViewKind,
} from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'
import { convertViewSpec, describeView, VIEW_KIND_LABELS, VIEW_KINDS } from './view-kinds'
import { ViewKindIcon } from './ViewKindIcon'
import { ViewNameDialog } from './ViewNameDialog'

export type ViewsBarProps = {
  onSelectView: (viewId: string) => void
}

/**
 * Adaptive progressive-disclosure Views control.
 * Renders a quiet `Graph ▾` menu in Calm Mode, and expands into a compact
 * segmented view strip once multiple views are pinned or a non-Graph view is active.
 */
export const ViewsBar = memo(function ViewsBar({ onSelectView }: ViewsBarProps) {
  const views = useExploreStore((state) => state.views)
  const activeView = useExploreStore(getActiveView)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const { renameView, duplicateView, setViewPinned, deleteView, createView, updateActiveViewSpec } =
    useExploreStore.getState()

  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()

  const [calmMenuOpen, setCalmMenuOpen] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [lifecycleMenuOpen, setLifecycleMenuOpen] = useState(false)

  const [axisDialog, setAxisDialog] = useState<'board' | 'timeline' | null>(null)
  const [pivotOpen, setPivotOpen] = useState(false)

  const [tableDialogOpen, setTableDialogOpen] = useState(false)
  const [tableEntityType, setTableEntityType] = useState<EntityNodeType | null>(null)
  const [tableName, setTableName] = useState('')

  const [graphDialogOpen, setGraphDialogOpen] = useState(false)
  const [graphName, setGraphName] = useState('')

  const [renameTargetId, setRenameTargetId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const calmFinalFocus = useReturnFocus(calmMenuOpen)
  const addFinalFocus = useReturnFocus(addMenuOpen)
  const lifecycleFinalFocus = useReturnFocus(lifecycleMenuOpen)

  const pinnedViews = useMemo(() => views.filter((view) => view.pinned), [views])
  const unpinnedViews = useMemo(() => views.filter((view) => !view.pinned), [views])
  // The built-in Graph always comes first and stays pinned.
  const visibleTabs = activeView.pinned ? pinnedViews : [...pinnedViews, activeView]

  const typeOptions = useMemo(() => entityOptions(document), [document])

  const hasEntityTypes = entityTypes.length > 0
  const tableType = entityTypes.find((entity) => entity.type === tableEntityType) ?? entityTypes[0]

  const isCalmMode = pinnedViews.length === 1 && activeView.id === GRAPH_VIEW_ID

  const openTableDialog = () => {
    setTableEntityType(entityTypes[0]?.type ?? null)
    setTableName('')
    setTableDialogOpen(true)
  }

  const createTable = (name: string) => {
    if (!tableType) return
    const config = createDefaultSheetConfig(tableType.type, { groupBy: tableType.defaultGroupBy ?? null })
    onSelectView(createView({ name, spec: { kind: 'sheet', config } }))
  }

  const openGraphDialog = () => {
    const count = views.filter((view) => view.spec.kind === 'graph').length
    setGraphName(`Graph ${count + 1}`)
    setGraphDialogOpen(true)
  }

  const openRenameDialog = (view: SavedView) => {
    setRenameTargetId(view.id)
    setRenameDraft(view.name)
  }

  const renderNewViewMenuItems = () => (
    <>
      {VIEW_KINDS.map(({ value, label }) => (
        <MenuItem
          key={value}
          disabled={value !== 'graph' && !hasEntityTypes}
          onClick={() => {
            if (value === 'graph') openGraphDialog()
            else if (value === 'sheet') openTableDialog()
            else if (value === 'matrix') setPivotOpen(true)
            else setAxisDialog(value)
          }}
        >
          New {label} View…
        </MenuItem>
      ))}
      {!hasEntityTypes && (
        <div className="px-2.5 py-1.5 text-xs text-muted">Add an entity type to create structured views.</div>
      )}
    </>
  )

  const renderUnpinnedMenuItems = () =>
    unpinnedViews.map((view) => {
      const isSelected = activeView.id === view.id
      return (
        <MenuItem key={view.id} onClick={() => onSelectView(view.id)}>
          <span className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5">
              {isSelected ? <CheckIcon width={12} height={12} className="shrink-0 text-foreground" /> : null}
              <span className="truncate">{view.name}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
              <ViewKindIcon kind={view.spec.kind} size={12} />
              {VIEW_KIND_LABELS[view.spec.kind]}
            </span>
          </span>
        </MenuItem>
      )
    })

  return (
    <>
      {isCalmMode ? (
        <Menu open={calmMenuOpen} onOpenChange={setCalmMenuOpen}>
          <MenuTrigger render={<ToolbarButton title={describeView(activeView)} />}>
            <ViewKindIcon kind="graph" />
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
            const isActive = activeView.id === view.id
            const isGraph = view.id === GRAPH_VIEW_ID
            const isUnpinned = !view.pinned

            const tab = (
              <>
                {isUnpinned && (
                  <span className="flex shrink-0 items-center text-muted">
                    <Icon name="pin" size={11} />
                  </span>
                )}
                <ViewKindIcon kind={view.spec.kind} className="shrink-0" />
                <span className={cn(isUnpinned && 'italic')}>{view.name}</span>
              </>
            )
            const tabProps = {
              title: describeView(view),
              onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
              className: cn(
                'flex h-full items-center gap-1.5 px-2.5 text-sm font-medium whitespace-nowrap transition-colors select-none hover:bg-hover hover:text-foreground data-popup-open:bg-hover data-popup-open:text-foreground',
                !isActive
                  ? 'text-muted'
                  : activeInspection === null
                    ? 'bg-hover text-foreground'
                    : 'bg-hover/60 text-muted',
              ),
            }
            if (isActive && !isGraph) {
              return (
                <Menu key={view.id} open={lifecycleMenuOpen} onOpenChange={setLifecycleMenuOpen}>
                  <MenuTrigger render={<button type="button" {...tabProps} />}>
                    {tab}
                    <ChevronDownIcon width={12} height={12} className="text-muted" />
                  </MenuTrigger>
                  <MenuContent finalFocus={lifecycleFinalFocus} className="min-w-48">
                    <MenuGroup>
                      <MenuGroupLabel>View Kind</MenuGroupLabel>
                      <MenuRadioGroup
                        value={view.spec.kind}
                        onValueChange={(kind: ViewKind) =>
                          updateActiveViewSpec((prev) => convertViewSpec(prev, kind, document))
                        }
                      >
                        {VIEW_KINDS.map(({ value, label }) => (
                          <MenuRadioItem key={value} value={value} disabled={value !== 'graph' && !hasEntityTypes}>
                            <span className="flex items-center gap-1.5">
                              <ViewKindIcon kind={value} />
                              {label}
                            </span>
                          </MenuRadioItem>
                        ))}
                      </MenuRadioGroup>
                    </MenuGroup>
                    <MenuSeparator />
                    <MenuItem onClick={() => openRenameDialog(view)}>Rename View…</MenuItem>
                    <MenuItem
                      onClick={() => {
                        const copyId = duplicateView(view.id)
                        if (copyId) onSelectView(copyId)
                      }}
                    >
                      Duplicate View
                    </MenuItem>
                    <MenuItem onClick={() => setViewPinned(view.id, !view.pinned)}>
                      {view.pinned ? 'Unpin from Bar' : 'Pin to Bar'}
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem variant="danger" onClick={() => deleteView(view.id)}>
                      Delete View
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )
            }

            return (
              <button key={view.id} type="button" {...tabProps} onClick={() => onSelectView(view.id)}>
                {tab}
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

      <ViewNameDialog
        open={tableDialogOpen}
        onClose={() => setTableDialogOpen(false)}
        title="New Table View"
        description="Create a saved table view for an entity type."
        confirmLabel="Create Table View"
        name={tableName}
        onNameChange={setTableName}
        disabled={!tableType}
        defaultName={tableType && `${tableType.label} Table`}
        onConfirm={createTable}
      >
        <Field label="Entity Type">
          <Select
            options={typeOptions}
            value={tableType?.type ?? null}
            onValueChange={setTableEntityType}
            placeholder="Choose Entity Type…"
          />
        </Field>
      </ViewNameDialog>

      <ViewNameDialog
        open={graphDialogOpen}
        onClose={() => setGraphDialogOpen(false)}
        title="New Graph View"
        description="Create another view of the whole map, with its own layout and filters."
        confirmLabel="Create Graph View"
        name={graphName}
        onNameChange={setGraphName}
        onConfirm={(name) => onSelectView(createView({ name, spec: { kind: 'graph' } }))}
      />

      <ViewNameDialog
        open={renameTargetId !== null}
        onClose={() => setRenameTargetId(null)}
        title="Rename View"
        confirmLabel="Save"
        name={renameDraft}
        onNameChange={setRenameDraft}
        onConfirm={(name) => {
          if (renameTargetId) renameView(renameTargetId, name)
        }}
      />
    </>
  )
})
