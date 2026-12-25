import { useId } from 'react'
import { Button } from '../components/ui/button'
import { ChoiceGroup } from '../components/ui/choice-group'
import { Sheet, SheetContent } from '../components/ui/sheet'
import { Switch } from '../components/ui/switch'
import { COLOR_OPTIONS } from './color-options'
import { DEFAULT_SETTINGS, useSettings, type Settings } from './settings'
import { useReturnFocus } from './use-return-focus'

type Options<K extends keyof Settings> = {
  value: Settings[K]
  label: string
}[]

const GRIDS: Options<'grid'> = [
  { value: 'dots', label: 'Dots' },
  { value: 'lines', label: 'Lines' },
  { value: 'none', label: 'None' },
]

const SCROLLS: Options<'scroll'> = [
  { value: 'pan', label: 'Pan' },
  { value: 'zoom', label: 'Zoom' },
]

const EDGES: Options<'edgeType'> = [
  { value: 'curve', label: 'Curved' },
  { value: 'straight', label: 'Straight' },
  { value: 'elbow', label: 'Elbow' },
]

const NEW_NODE_COLORS = [
  {
    value: 'none' as const,
    label: 'None',
    content: <span className="size-full border border-muted" />,
  },
  ...COLOR_OPTIONS,
]

const bordered = 'border-border data-checked:border-foreground'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/** Changes apply right away. */
export function SettingsSheet({ open, onOpenChange }: Props) {
  const settings = useSettings()
  const set = (change: Partial<Settings>) => useSettings.setState(change)
  const finalFocus = useReturnFocus(open)
  const snapHintId = useId()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Settings"
        description="Saved in this browser."
        dimmed={false}
        finalFocus={finalFocus}
        footer={
          <Button onClick={() => set(DEFAULT_SETTINGS)}>
            Reset to defaults
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <ChoiceGroup
            label="Grid"
            options={GRIDS}
            value={settings.grid}
            onValueChange={(grid) => set({ grid })}
            className="grid grid-cols-3"
            optionClassName={bordered}
          />
          <div className="flex flex-col gap-1.5">
            <Switch
              label="Snap to grid"
              aria-describedby={snapHintId}
              checked={settings.snapToGrid}
              onCheckedChange={(snapToGrid) => set({ snapToGrid })}
            />
            <p id={snapHintId} className="text-sm text-muted">
              Line nodes up with the grid as you drag them.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <ChoiceGroup
              label="Scroll to"
              options={SCROLLS}
              value={settings.scroll}
              onValueChange={(scroll) => set({ scroll })}
              className="grid grid-cols-2"
              optionClassName={bordered}
            />
            <p className="text-sm text-muted">
              {settings.scroll === 'pan'
                ? 'Hold Ctrl or Cmd to zoom instead.'
                : 'Hold Shift to pan instead.'}
            </p>
          </div>
          <ChoiceGroup
            label="Connection lines"
            options={EDGES}
            value={settings.edgeType}
            onValueChange={(edgeType) => set({ edgeType })}
            className="grid grid-cols-3"
            optionClassName={bordered}
          />
          <ChoiceGroup
            label="New node color"
            options={NEW_NODE_COLORS}
            value={settings.newNodeColor}
            onValueChange={(newNodeColor) => set({ newNodeColor })}
            className="grid grid-cols-9"
            optionClassName="h-auto aspect-square p-0.5"
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
