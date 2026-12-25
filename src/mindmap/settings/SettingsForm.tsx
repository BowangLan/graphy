import { useId } from 'react'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Switch } from '../../components/ui/switch'
import { COLOR_OPTIONS } from '../appearance/color-options'
import { useSettings, type Settings } from '../state/settings'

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
  { value: 'organic', label: 'Organic' },
  { value: 'arc', label: 'Arc' },
  { value: 'straight', label: 'Straight' },
  { value: 'smooth-step', label: 'Smooth Step' },
  { value: 'elbow', label: 'Elbow' },
]

const FOCUS_BEHAVIORS: Options<'focusBehavior'> = [
  { value: 'highlight', label: 'Highlight' },
  { value: 'relayout', label: 'Focus Layout' },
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

const set = (change: Partial<Settings>) => useSettings.setState(change)

/** Changes apply right away. */
export function SettingsForm() {
  const settings = useSettings()
  const snapHintId = useId()
  const hideOthersHintId = useId()
  const expandNodeHintId = useId()

  return (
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
          label="Snap to Grid"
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
          label="Scroll To"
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
        label="Edge Shape"
        options={EDGES}
        value={settings.edgeType}
        onValueChange={(edgeType) => set({ edgeType })}
        className="grid grid-cols-3"
        optionClassName={bordered}
      />
      <ChoiceGroup
        label="New Node Color"
        options={NEW_NODE_COLORS}
        value={settings.newNodeColor}
        onValueChange={(newNodeColor) => set({ newNodeColor })}
        className="grid grid-cols-9"
        optionClassName="h-auto aspect-square p-0.5"
      />
      <div className="flex flex-col gap-1.5">
        <ChoiceGroup
          label="Focus Node Behavior"
          options={FOCUS_BEHAVIORS}
          value={settings.focusBehavior}
          onValueChange={(focusBehavior) => set({ focusBehavior })}
          className="grid grid-cols-2"
          optionClassName={bordered}
        />
        <p className="text-sm text-muted">
          {settings.focusBehavior === 'highlight'
            ? 'Highlight the selected node and its connected edges.'
            : 'Center the selected node with incoming nodes on the left, outgoing on the right, and bidirectional above or below.'}
        </p>
      </div>
      {settings.focusBehavior === 'relayout' && (
        <div className="flex flex-col gap-3 border-l border-border pl-3">
          <div className="flex flex-col gap-1.5">
            <Switch
              label="Hide Other Nodes"
              aria-describedby={hideOthersHintId}
              checked={settings.focusHideOthers}
              onCheckedChange={(focusHideOthers) => set({ focusHideOthers })}
            />
            <p id={hideOthersHintId} className="text-sm text-muted">
              Hide nodes not connected to the focused node instead of scattering
              them around.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Switch
              label="Expand Focused Node"
              aria-describedby={expandNodeHintId}
              checked={settings.focusExpandNode}
              onCheckedChange={(focusExpandNode) => set({ focusExpandNode })}
            />
            <p id={expandNodeHintId} className="text-sm text-muted">
              Show the focused entity node’s type and properties without editing
              it.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
