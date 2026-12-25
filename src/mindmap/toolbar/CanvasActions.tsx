import { memo } from 'react'
import { ToolbarButton } from '../../canvas/ToolbarButton'
import { KeyboardIcon, SettingsIcon } from '../../components/ui/icons'

type Props = { onOpenHelp: () => void; onOpenSettings: () => void }

/** The mind map's buttons in the canvas toolbar. */
export const CanvasActions = memo(function CanvasActions({
  onOpenHelp,
  onOpenSettings,
}: Props) {
  return (
    <>
      <ToolbarButton label="Keyboard shortcuts" onClick={onOpenHelp}>
        <KeyboardIcon />
      </ToolbarButton>
      <ToolbarButton label="Settings" onClick={onOpenSettings}>
        <SettingsIcon />
      </ToolbarButton>
    </>
  )
})
