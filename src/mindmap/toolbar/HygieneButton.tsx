import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { Tooltip } from '../../components/ui/tooltip'
import { computeHygieneReport } from '../../graph/queries'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

/** Compact toolbar button showing data-debt issue count and toggling the Hygiene Corral. */
export const HygieneButton = memo(function HygieneButton() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const isCorralActive = useExploreStore(
    (state) => state.activeInspection?.kind === 'corral',
  )
  const setInspection = useExploreStore((state) => state.setInspection)
  const clearInspection = useExploreStore((state) => state.clearInspection)
  const setHygieneOpen = useExploreStore((state) => state.setHygieneOpen)

  const report = useMemo(() => computeHygieneReport(document), [document])

  if (document.edges.length === 0 && entityTypes.length === 0) return null

  const hasMissing =
    report.missingProperties.length + report.invalidProperties.length > 0
  const debtCount =
    report.missingProperties.length +
    report.invalidProperties.length +
    report.brokenLinks.length

  const handleClick = () => {
    if (isCorralActive) {
      clearInspection()
    } else {
      setInspection({
        kind: 'corral',
        tab: hasMissing ? 'missing' : 'broken',
      })
      setHygieneOpen(true)
    }
  }

  return (
    <Tooltip label="Graph Hygiene" side="bottom">
      <Button
        variant="ghost"
        aria-label="Graph Hygiene"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleClick}
        aria-pressed={isCorralActive}
        className={cn(
          'border-border bg-surface px-2 text-sm',
          isCorralActive && 'border-border-strong bg-hover text-foreground',
        )}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M8 1.75 13.25 4v4.25c0 3-2.1 5.1-5.25 6-3.15-.9-5.25-3-5.25-6V4L8 1.75Z" />
          {debtCount === 0 ? (
            <path d="m5.75 8.25 1.5 1.5 3-3.25" />
          ) : (
            <path d="M8 5.25v3.25M8 10.75v.5" />
          )}
        </svg>
        {hasMissing && (
          <span
            aria-hidden="true"
            className="inline-block size-[5px] shrink-0 bg-danger"
          />
        )}
        <span className="text-xs tabular-nums">{debtCount}</span>
      </Button>
    </Tooltip>
  )
})
