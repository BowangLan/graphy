import { useState } from 'react'
import { Checkbox } from '../components/ui/checkbox'
import { ChoiceGroup } from '../components/ui/choice-group'
import { RadioGroup } from '../components/ui/radio-group'
import { Slider } from '../components/ui/slider'
import { Switch } from '../components/ui/switch'
import { Section } from './Section'

export function TogglesSection() {
  const [align, setAlign] = useState<'left' | 'right'>('left')

  return (
    <Section title="Toggles and slider">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Checkbox label="Snap to grid" defaultChecked />
          <Checkbox label="Some selected" indeterminate />
          <Checkbox label="Unavailable" disabled />
          <Switch label="Show grid" defaultChecked />
        </div>
        <RadioGroup
          label="Direction"
          defaultValue="horizontal"
          options={[
            { value: 'horizontal', label: 'Horizontal' },
            { value: 'vertical', label: 'Vertical' },
          ]}
        />
        <Slider label="Opacity" defaultValue={60} className="sm:col-span-2" />
        <ChoiceGroup
          label="Align"
          options={[
            { value: 'left', label: 'Left' },
            { value: 'right', label: 'Right' },
          ]}
          value={align}
          onValueChange={setAlign}
          className="grid grid-cols-2"
          optionClassName="border-border data-checked:border-foreground"
        />
      </div>
    </Section>
  )
}
