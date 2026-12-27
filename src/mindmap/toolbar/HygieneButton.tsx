import { ToolbarButton } from './ToolbarButton'
import { UiIcon } from '../../components/ui/icons'
import { memo, useMemo } from 'react'
import { Tooltip } from '../../components/ui/tooltip'
import { computeHygieneReport } from '../../graph/queries'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

/** Compact toolbar button showing data-debt issue count and toggling the Hygiene Corral. */
export const HygieneButton = memo(function HygieneButton() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const isCorralActive = useExploreStore((state) => state.activeInspection?.kind === 'corral')
  const { setInspection, clearInspection, setHygieneOpen } = useExploreStore.getState()

  const report = useMemo(() => computeHygieneReport(document), [document])

  if (document.edges.length === 0 && entityTypes.length === 0) return null

  const hasMissing = report.missingProperties.length + report.invalidProperties.length > 0
  const debtCount = report.missingProperties.length + report.invalidProperties.length + report.brokenLinks.length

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
      <ToolbarButton
        aria-label="Graph Hygiene"
        onClick={handleClick}
        aria-pressed={isCorralActive}
        active={isCorralActive}
        className="px-2"
      >
        <UiIcon width="13" height="13">
          <path d="M8 1.75 13.25 4v4.25c0 3-2.1 5.1-5.25 6-3.15-.9-5.25-3-5.25-6V4L8 1.75Z" />
          {debtCount === 0 ? <path d="m5.75 8.25 1.5 1.5 3-3.25" /> : <path d="M8 5.25v3.25M8 10.75v.5" />}
        </UiIcon>
        {hasMissing && <span aria-hidden="true" className="inline-block size-[5px] shrink-0 bg-danger" />}
        <span className="text-xs tabular-nums">{debtCount}</span>
      </ToolbarButton>
    </Tooltip>
  )
})
