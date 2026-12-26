import { Button } from '../../components/ui/button'
import { PlayIcon } from '../../components/ui/icons'
import { Select } from '../../components/ui/select'
import { Switch } from '../../components/ui/switch'
import { previewSound } from '../sounds/player'
import {
  EVENTS,
  SOUND_OPTIONS,
  type Cue,
  type SoundPreference,
} from '../sounds/preferences'
import { useSettings } from '../state/settings'

const groups: Record<string, Cue[]> = {
  Nodes: [
    'hover',
    'select',
    'create',
    'remove',
    'lift',
    'drop',
    'edit',
    'finish',
    'expand',
    'collapse',
  ],
  Connections: ['edge', 'connect', 'disconnect'],
  Interface: [
    'open',
    'close',
    'view',
    'layout',
    'inspection',
    'preset',
    'change',
  ],
}

function update(cue: Cue, change: Partial<SoundPreference>) {
  useSettings.setState(({ soundEvents }) => ({
    soundEvents: { ...soundEvents, [cue]: { ...soundEvents[cue], ...change } },
  }))
  previewSound(cue)
}

export function SoundSettings() {
  const { sounds, soundEvents } = useSettings()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Switch
          label="Sound Effects"
          checked={sounds}
          onCheckedChange={(sounds) => useSettings.setState({ sounds })}
        />
        <p className="text-sm text-muted">
          Turn off all sounds without changing your choices.
        </p>
      </div>
      {Object.entries(groups).map(([title, cues]) => (
        <fieldset key={title} className="flex min-w-0 flex-col gap-1.5">
          <legend className="mb-2 w-full border-b border-border pb-1.5 font-medium">
            {title}
          </legend>
          {cues.map((cue) => {
            const [label] = EVENTS[cue]
            const { enabled, sound } = soundEvents[cue]
            return (
              <div
                key={cue}
                className="grid grid-cols-[1fr_6rem_auto] items-center gap-1.5"
              >
                <Switch
                  label={label}
                  checked={enabled}
                  onCheckedChange={(enabled) => update(cue, { enabled })}
                />
                <Select
                  aria-label={`${label} Sound`}
                  className="h-7 text-sm"
                  options={SOUND_OPTIONS}
                  value={sound}
                  onValueChange={(sound) => update(cue, { sound })}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`Preview ${label} Sound`}
                  disabled={!sounds || !enabled}
                  onClick={() => previewSound(cue)}
                >
                  <PlayIcon />
                </Button>
              </div>
            )
          })}
        </fieldset>
      ))}
    </div>
  )
}
