import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { computeHygieneReport } from '../../graph/queries'
import { useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'

/** Toolbar button showing graph hygiene issue count and toggling the Hygiene Corral. */
export const HygieneButton = memo(function HygieneButton() {
  const document = useGraph((graph) => graph.document)
  const isCorralActive = useExploreStore(
    (state) => state.activeMode?.kind === 'corral',
  )
  const setActiveMode = useExploreStore((state) => state.setActiveMode)
  const clearActiveMode = useExploreStore((state) => state.clearActiveMode)
  const setHygieneOpen = useExploreStore((state) => state.setHygieneOpen)

  const report = useMemo(() => computeHygieneReport(document), [document])
  const hasMissing = report.missingProperties.length > 0

  const handleClick = () => {
    if (isCorralActive) {
      clearActiveMode()
      setHygieneOpen(false)
    } else {
      setActiveMode({ kind: 'corral', tab: 'missing' })
      setHygieneOpen(true)
    }
  }

  return (
    <Button
      variant="ghost"
      onMouseDown={(event) => event.preventDefault()}
      onClick={handleClick}
      aria-pressed={isCorralActive}
      className={cn(
        'border-border bg-surface px-2.5 text-sm',
        isCorralActive && 'border-border-strong bg-hover text-foreground',
      )}
    >
      {hasMissing && (
        <span
          aria-hidden="true"
          className="inline-block size-[5px] shrink-0 bg-danger"
        />
      )}
      <span>Hygiene</span>
      <span className="text-xs tabular-nums">· {report.totalCount}</span>
    </Button>
  )
})
