import { memo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Sheet, SheetContent } from '../../components/ui/sheet'
import { Tab, TabPanel, Tabs, TabsList } from '../../components/ui/tabs'
import { useReturnFocus } from '../hooks/use-return-focus'
import { DEFAULT_SETTINGS, useSettings } from '../state/settings'
import { SettingsForm } from './SettingsForm'
import { SoundSettings } from './SoundSettings'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const SettingsSheet = memo(function SettingsSheet({
  open,
  onOpenChange,
}: Props) {
  const [tab, setTab] = useState('general')
  const finalFocus = useReturnFocus(open)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Settings"
        description="Saved in this browser."
        dimmed={false}
        finalFocus={finalFocus}
        footer={
          tab === 'sounds' ? (
            <Button
              onClick={() =>
                useSettings.setState({
                  soundEvents: DEFAULT_SETTINGS.soundEvents,
                })
              }
            >
              Reset Event Sounds
            </Button>
          ) : (
            <Button onClick={() => useSettings.setState(DEFAULT_SETTINGS)}>
              Reset All Settings
            </Button>
          )
        }
      >
        <Tabs value={tab} onValueChange={(next) => setTab(String(next))}>
          <TabsList>
            <Tab value="general">General</Tab>
            <Tab value="sounds">Sounds</Tab>
          </TabsList>
          <TabPanel value="general">
            <SettingsForm />
          </TabPanel>
          <TabPanel value="sounds">
            <SoundSettings />
          </TabPanel>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
})
