import { memo } from 'react'
import { MinusIcon, PlusIcon } from '../components/ui/icons'
import { ToolbarButton } from './ToolbarButton'

type Props = {
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
}

export const ZoomControls = memo(function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
}: Props) {
  return (
    <>
      <ToolbarButton label="Zoom Out" onClick={onZoomOut}>
        <MinusIcon />
      </ToolbarButton>
      <ToolbarButton
        label="Reset Zoom to 100%"
        className="w-13 text-sm font-normal tabular-nums"
        onClick={onReset}
      >
        {Math.round(zoom * 100)}%
      </ToolbarButton>
      <ToolbarButton label="Zoom In" onClick={onZoomIn}>
        <PlusIcon />
      </ToolbarButton>
    </>
  )
})
