import { memo, useCallback, useEffect, useRef, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { Tooltip } from '../../components/ui/tooltip'
import { getEntityTypeConfig } from '../../graph/node-types'
import { getNodeColor } from '../appearance/colors'
import { useExploreStore, type GroupSummary } from '../state/explore'
import { useEntityTypes } from '../state/store'
import { findScrollSpyGroupId } from './group-rail'

export type GroupRailProps = {
  canvasRef: RefObject<CanvasHandle | null>
  onFocusGroup: (group: GroupSummary) => void
  onFitAllGroups: () => void
  onRegisterSync?: (fn: () => void) => void
}

/**
 * Monochrome 160px Left Vertical Group Rail stacked above SpatialRadar.
 * Auto-hides when fewer than 2 groups exist; collapsible via `G`.
 */
export const GroupRail = memo(function GroupRail({
  canvasRef,
  onFocusGroup,
  onFitAllGroups,
  onRegisterSync,
}: GroupRailProps) {
  const stageGroups = useExploreStore((s) => s.stageGroups)
  const groupRailOpen = useExploreStore((s) => s.groupRailOpen)
  const toggleGroupRail = useExploreStore((s) => s.toggleGroupRail)
  const soloGroupId = useExploreStore((s) => s.soloGroupId)
  const setSoloGroupId = useExploreStore((s) => s.setSoloGroupId)
  const activeGroupId = useExploreStore((s) => s.activeGroupId)
  const setActiveGroupId = useExploreStore((s) => s.setActiveGroupId)
  const entityTypes = useEntityTypes()

  const rafRef = useRef(0)

  const syncScrollSpy = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      const handle = canvasRef.current
      if (!handle) return
      const groups = useExploreStore.getState().stageGroups
      if (groups.length < 2) return
      const next = findScrollSpyGroupId(
        groups,
        handle.getCamera(),
        handle.getViewportSize(),
      )
      if (useExploreStore.getState().activeGroupId !== next) {
        useExploreStore.getState().setActiveGroupId(next)
      }
    })
  }, [canvasRef])

  useEffect(() => {
    onRegisterSync?.(syncScrollSpy)
    return () => cancelAnimationFrame(rafRef.current)
  }, [onRegisterSync, syncScrollSpy])

  if (stageGroups.length < 2) return null

  const totalCount = stageGroups.reduce((sum, g) => sum + g.count, 0)

  if (!groupRailOpen) {
    return (
      <div className="border border-border bg-surface">
        <Tooltip label="Show Groups (G)">
          <Button
            variant="ghost"
            size="small"
            aria-label="Show Groups"
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleGroupRail}
            className="h-8 gap-1.5 px-2.5 text-xs"
          >
            <span className="font-medium">Groups</span>
            <span className="text-muted tabular-nums">{stageGroups.length}</span>
          </Button>
        </Tooltip>
      </div>
    )
  }

  return (
    <nav
      aria-label="Groups"
      className="flex w-[160px] flex-col border border-border bg-surface select-none"
    >
      <div className="flex h-7 items-center justify-between border-b border-border px-2">
        <span className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted uppercase">
          <span>Groups</span>
          <span className="tabular-nums">{stageGroups.length}</span>
        </span>
        <Tooltip label="Hide Groups (G)">
          <button
            type="button"
            aria-label="Hide Groups"
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleGroupRail}
            className="flex size-5 items-center justify-center text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            –
          </button>
        </Tooltip>
      </div>

      <div className="flex max-h-[calc(100vh-232px)] flex-col overflow-y-auto py-0.5">
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (soloGroupId !== null) setSoloGroupId(null)
            setActiveGroupId(null)
            onFitAllGroups()
          }}
          className={cn(
            'relative flex h-7 w-full items-center justify-between gap-2 px-2 text-left text-xs transition-colors hover:bg-hover hover:text-foreground',
            activeGroupId === null && soloGroupId === null
              ? 'bg-hover font-medium text-foreground'
              : 'text-muted',
          )}
        >
          {activeGroupId === null && soloGroupId === null && (
            <span className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />
          )}
          <span className="truncate">All Groups</span>
          <span className="shrink-0 text-muted tabular-nums">{totalCount}</span>
        </button>

        {stageGroups.map((group) => {
          const isActive = activeGroupId === group.id
          const isSolo = soloGroupId === group.id
          const typeConfig = group.entityType
            ? getEntityTypeConfig(entityTypes, group.entityType)
            : undefined
          const accent =
            typeConfig && typeConfig.colorMode !== 'none'
              ? getNodeColor({
                  color: typeConfig.color,
                  colorMode: typeConfig.colorMode,
                })
              : undefined

          return (
            <div
              key={group.id}
              className={cn(
                'group/row relative flex h-7 items-center transition-colors hover:bg-hover',
                isActive || isSolo ? 'bg-hover' : '',
              )}
            >
              {(isActive || isSolo) && (
                <span className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />
              )}
              <button
                type="button"
                title={`${group.label} · ${group.count}${group.summary ? ` · ${group.summary}` : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setActiveGroupId(group.id)
                  onFocusGroup(group)
                }}
                onDoubleClick={() => {
                  const nextSolo = isSolo ? null : group.id
                  setSoloGroupId(nextSolo)
                  setActiveGroupId(group.id)
                  if (nextSolo) onFocusGroup(group)
                }}
                className={cn(
                  'flex h-full min-w-0 flex-1 items-center gap-1.5 pr-1 pl-2 text-left text-xs transition-colors',
                  isActive || isSolo
                    ? 'font-medium text-foreground'
                    : 'text-muted group-hover/row:text-foreground',
                )}
              >
                {accent && (
                  <span
                    className="size-1.5 shrink-0"
                    style={{ background: accent }}
                  />
                )}
                <span className="truncate">{group.label}</span>
              </button>

              <div className="flex shrink-0 items-center gap-1 pr-1.5">
                <Tooltip label={isSolo ? 'Exit Solo (Esc)' : 'Solo Group'}>
                  <button
                    type="button"
                    aria-label={isSolo ? `Exit Solo ${group.label}` : `Solo ${group.label}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.stopPropagation()
                      const nextSolo = isSolo ? null : group.id
                      setSoloGroupId(nextSolo)
                      setActiveGroupId(group.id)
                      if (nextSolo) onFocusGroup(group)
                    }}
                    className={cn(
                      'px-1 py-0.5 text-[10px] font-medium uppercase transition-opacity',
                      isSolo
                        ? 'bg-foreground text-background opacity-100'
                        : 'border border-border bg-surface text-muted opacity-0 hover:border-foreground hover:text-foreground group-hover/row:opacity-100 focus-visible:opacity-100',
                    )}
                  >
                    Solo
                  </button>
                </Tooltip>
                <span className="text-xs text-muted tabular-nums">
                  {group.count}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </nav>
  )
})
