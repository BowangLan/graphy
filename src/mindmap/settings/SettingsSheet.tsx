import { memo } from 'react'
import { Button } from '../../components/ui/button'
import { Sheet, SheetContent } from '../../components/ui/sheet'
import { useReturnFocus } from '../hooks/use-return-focus'
import { DEFAULT_SETTINGS, useSettings } from '../state/settings'
import { SettingsForm } from './SettingsForm'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const SettingsSheet = memo(function SettingsSheet({
  open,
  onOpenChange,
}: Props) {
  const finalFocus = useReturnFocus(open)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Settings"
        description="Saved in this browser."
        dimmed={false}
        finalFocus={finalFocus}
        footer={
          <Button onClick={() => useSettings.setState(DEFAULT_SETTINGS)}>
            Reset to defaults
          </Button>
        }
      >
        <SettingsForm />
      </SheetContent>
    </Sheet>
  )
})
